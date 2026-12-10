import "dotenv/config";
import http from "http";
import { io as ClientSocket, Socket as ClientSocketType } from "socket.io-client";
import app from "../src/app.js";
import { initSocketServer } from "../src/realtime/socket.js";
import { supabaseAdmin, supabaseAuth } from "../src/lib/supabase.js";
import { migrationDb } from "../src/lib/migration-db.js";

async function run() {
  console.log("=== Starting Private Chat Read Receipts Verification ===");

  const server = http.createServer(app);
  initSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const timestamp = Date.now();
  const emailA = `read_a_${timestamp}@speake.test`;
  const emailB = `read_b_${timestamp}@speake.test`;
  const emailC = `read_c_${timestamp}@speake.test`;
  const password = "TestPassword123!";

  let userAId = "";
  let userBId = "";
  let userCId = "";
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let convId = "";

  let socketA: ClientSocketType | null = null;
  let socketB: ClientSocketType | null = null;
  let socketC: ClientSocketType | null = null;

  try {
    // 1. Create test users
    console.log("1. Creating test users...");
    const createA = await supabaseAdmin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { username: `user_read_a_${timestamp}` },
    });
    userAId = createA.data.user!.id;

    const createB = await supabaseAdmin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { username: `user_read_b_${timestamp}` },
    });
    userBId = createB.data.user!.id;

    const createC = await supabaseAdmin.auth.admin.createUser({
      email: emailC,
      password,
      email_confirm: true,
      user_metadata: { username: `user_read_c_${timestamp}` },
    });
    userCId = createC.data.user!.id;

    // Login users to get access tokens
    const loginA = await supabaseAuth.auth.signInWithPassword({ email: emailA, password });
    tokenA = loginA.data.session!.access_token;

    const loginB = await supabaseAuth.auth.signInWithPassword({ email: emailB, password });
    tokenB = loginB.data.session!.access_token;

    const loginC = await supabaseAuth.auth.signInWithPassword({ email: emailC, password });
    tokenC = loginC.data.session!.access_token;

    console.log("  ✓ Test users created and authenticated");

    // 2. Seed conversation between User A and User B
    console.log("2. Seeding conversation and participants...");
    const [u1, u2] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    const convInsert = await migrationDb.query(
      `INSERT INTO public.conversations (user_one_id, user_two_id, created_at, updated_at)
       VALUES ($1, $2, NOW() - INTERVAL '10 minutes', NOW() - INTERVAL '10 minutes')
       RETURNING id`,
      [u1, u2],
    );
    convId = convInsert.rows[0].id;

    await migrationDb.query(
      `INSERT INTO public.conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)`,
      [convId, u1, u2],
    );
    console.log(`  ✓ Conversation ${convId} initialized`);

    // 3. Authorization Checks: Unauthenticated & Non-participant rejection
    console.log("3. Testing authorization checks...");
    const unauthRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (unauthRes.status !== 401) {
      throw new Error(`Expected 401 for unauthenticated read, got ${unauthRes.status}`);
    }
    console.log("  ✓ Unauthenticated read request rejected with 401");

    const nonPartRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/read`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenC}`,
      },
      body: JSON.stringify({}),
    });
    if (nonPartRes.status !== 403) {
      throw new Error(`Expected 403 for non-participant read, got ${nonPartRes.status}`);
    }
    console.log("  ✓ Non-participant read request rejected with 403");

    // 4. Invariant: Merely opening conversation list must NOT trigger read receipts
    console.log("4. Testing conversation list viewing does not trigger read receipts...");
    const listRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    if (listRes.status !== 200) {
      throw new Error(`Expected 200 for conversation list, got ${listRes.status}`);
    }
    const partCheck = await migrationDb.query(
      `SELECT last_read_message_id FROM public.conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [convId, userAId],
    );
    if (partCheck.rows[0]?.last_read_message_id !== null) {
      throw new Error("Viewing conversation list unexpectedly advanced read cursor");
    }
    console.log("  ✓ Visiting conversation list preserves null read cursor");

    // 5. Connect authenticated Socket.IO clients
    console.log("5. Connecting Socket.IO clients...");
    socketA = ClientSocket(baseUrl, {
      extraHeaders: { Cookie: `speake_access_token=${tokenA}` },
      transports: ["websocket"],
    });
    socketB = ClientSocket(baseUrl, {
      extraHeaders: { Cookie: `speake_access_token=${tokenB}` },
      transports: ["websocket"],
    });
    socketC = ClientSocket(baseUrl, {
      extraHeaders: { Cookie: `speake_access_token=${tokenC}` },
      transports: ["websocket"],
    });

    await Promise.all([
      new Promise<void>((res) => socketA!.on("connect", () => res())),
      new Promise<void>((res) => socketB!.on("connect", () => res())),
      new Promise<void>((res) => socketC!.on("connect", () => res())),
    ]);
    console.log("  ✓ All sockets authenticated and connected");

    // 6. User B sends two messages: Msg 1 and Msg 2
    console.log("6. User B sends two messages...");
    const sendMsg1 = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenB}`,
      },
      body: JSON.stringify({ content: "Message 1 from User B" }),
    });
    const msg1Data = await sendMsg1.json();
    const msg1Id = msg1Data.message.id;

    // Small delay to ensure timestamp separation
    await new Promise((r) => setTimeout(r, 50));

    const sendMsg2 = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenB}`,
      },
      body: JSON.stringify({ content: "Message 2 from User B" }),
    });
    const msg2Data = await sendMsg2.json();
    const msg2Id = msg2Data.message.id;
    console.log(`  ✓ Sent Msg 1 (${msg1Id}) and Msg 2 (${msg2Id})`);

    // Initially, User B checks messages: both must have isSeen = false
    const initCheckB = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenB}` },
    });
    const initBodyB = await initCheckB.json();
    const msg1Seen = initBodyB.messages.find((m: any) => m.id === msg1Id)?.isSeen;
    const msg2Seen = initBodyB.messages.find((m: any) => m.id === msg2Id)?.isSeen;
    if (msg1Seen !== false || msg2Seen !== false) {
      throw new Error(`Expected messages initially unseen, got msg1=${msg1Seen}, msg2=${msg2Seen}`);
    }
    console.log("  ✓ Initial messages correctly have isSeen = false for sender");

    // 7. User A attempts to mark read BEFORE joining conversation (inactive window)
    console.log("7. Testing inactive window rejection...");
    const readEventsB: any[] = [];
    const readEventsA: any[] = [];
    const readEventsC: any[] = [];

    socketB.on("conversation:read", (data) => readEventsB.push(data));
    socketA.on("conversation:read", (data) => readEventsA.push(data));
    socketC.on("conversation:read", (data) => readEventsC.push(data));

    socketA.emit("conversation:read", { conversationId: convId, messageId: msg2Id });
    await new Promise((r) => setTimeout(r, 200));

    if (readEventsB.length > 0) {
      throw new Error("Read event emitted while socket had not joined the conversation");
    }
    console.log("  ✓ Inactive socket connection correctly ignored");

    // 8. User A joins conversation (opens chat card) and marks Msg 2 as read
    console.log("8. User A opens conversation and marks Msg 2 as read...");
    const joinRes = await new Promise<any>((resolve) => {
      socketA!.emit("conversation:join", { conversationId: convId }, resolve);
    });
    if (!joinRes?.success) {
      throw new Error(`Failed to join conversation: ${JSON.stringify(joinRes)}`);
    }

    const readRes = await new Promise<any>((resolve) => {
      socketA!.emit("conversation:read", { conversationId: convId, messageId: msg2Id }, resolve);
    });
    if (!readRes?.success) {
      throw new Error(`Failed to mark conversation read: ${JSON.stringify(readRes)}`);
    }
    await new Promise((r) => setTimeout(r, 100));

    // Verify targeted socket delivery:
    // User B receives the event
    if (readEventsB.length !== 1) {
      throw new Error(`Expected 1 read event for User B, got ${readEventsB.length}`);
    }
    if (readEventsB[0].conversationId !== convId || readEventsB[0].lastReadMessageId !== msg2Id) {
      throw new Error(`Unexpected read event payload: ${JSON.stringify(readEventsB[0])}`);
    }
    // User A (the reader) must NOT receive the event
    if (readEventsA.length !== 0) {
      throw new Error(`User A should not receive conversation:read event, got ${readEventsA.length}`);
    }
    // User C (unrelated) must NOT receive the event
    if (readEventsC.length !== 0) {
      throw new Error(`User C should not receive conversation:read event, got ${readEventsC.length}`);
    }
    console.log("  ✓ Read event delivered strictly to User B (sender) only");

    // Verify database cursor updated
    const cursorCheck = await migrationDb.query(
      `SELECT last_read_message_id FROM public.conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [convId, userAId],
    );
    if (cursorCheck.rows[0]?.last_read_message_id !== msg2Id) {
      throw new Error(`Expected DB cursor ${msg2Id}, got ${cursorCheck.rows[0]?.last_read_message_id}`);
    }
    console.log("  ✓ Database last_read_message_id successfully updated to Msg 2");

    // 9. Forward-only progression & duplicate suppression
    console.log("9. Testing forward-only cursor progression and duplicate suppression...");
    // A) Attempt to move backwards to Msg 1
    socketA.emit("conversation:read", { conversationId: convId, messageId: msg1Id });
    await new Promise((r) => setTimeout(r, 200));
    if (readEventsB.length !== 1) {
      throw new Error("Backward cursor movement triggered an unexpected read event");
    }

    // B) Attempt duplicate read on Msg 2
    socketA.emit("conversation:read", { conversationId: convId, messageId: msg2Id });
    await new Promise((r) => setTimeout(r, 200));
    if (readEventsB.length !== 1) {
      throw new Error("Duplicate read triggered an unexpected read event");
    }

    // DB cursor must still be msg2Id
    const cursorCheck2 = await migrationDb.query(
      `SELECT last_read_message_id FROM public.conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [convId, userAId],
    );
    if (cursorCheck2.rows[0]?.last_read_message_id !== msg2Id) {
      throw new Error("Cursor corrupted by backward or duplicate read attempt");
    }
    console.log("  ✓ Backward and duplicate read attempts correctly ignored");

    // 10. Verify message Seen indicators
    console.log("10. Testing Seen indicator visibility...");
    // For User B (sender): Both Msg 1 and Msg 2 must have isSeen = true
    const checkB = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenB}` },
    });
    const bodyB = await checkB.json();
    const msg1SeenB = bodyB.messages.find((m: any) => m.id === msg1Id)?.isSeen;
    const msg2SeenB = bodyB.messages.find((m: any) => m.id === msg2Id)?.isSeen;
    if (msg1SeenB !== true || msg2SeenB !== true) {
      throw new Error(`Expected both messages seen by sender, got msg1=${msg1SeenB}, msg2=${msg2SeenB}`);
    }
    console.log("  ✓ User B (sender) sees both Msg 1 and Msg 2 as Seen (earlier messages included)");

    // For User A (recipient): Received messages must NEVER show Seen indicator
    const checkA = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const bodyA = await checkA.json();
    const msg1SeenA = bodyA.messages.find((m: any) => m.id === msg1Id)?.isSeen;
    const msg2SeenA = bodyA.messages.find((m: any) => m.id === msg2Id)?.isSeen;
    if (msg1SeenA !== false || msg2SeenA !== false) {
      throw new Error(`Recipient User A must not see Seen on received messages, got msg1=${msg1SeenA}, msg2=${msg2SeenA}`);
    }
    console.log("  ✓ User A (recipient) correctly has isSeen = false on received messages");

    // 11. Real-time arrival while conversation is actively open
    console.log("11. Testing message arrival while conversation is actively open...");
    // User B joins conversation too
    socketB.emit("conversation:join", { conversationId: convId });
    await new Promise((r) => setTimeout(r, 100));

    // Listen for conversation:message on socketA
    const messagePromiseA = new Promise<any>((resolve) => {
      socketA!.once("conversation:message", (data) => resolve(data));
    });

    const sendMsg3 = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenB}`,
      },
      body: JSON.stringify({ content: "Message 3 from User B" }),
    });
    const msg3Data = await sendMsg3.json();
    const msg3Id = msg3Data.message.id;

    const receivedMessageA = await messagePromiseA;
    if (receivedMessageA.message.id !== msg3Id) {
      throw new Error(`Expected Msg 3 (${msg3Id}), got ${receivedMessageA.message.id}`);
    }
    console.log("  ✓ User A received Msg 3 in real time");

    // User A displays it and emits read for Msg 3
    const read3Res = await new Promise<any>((resolve) => {
      socketA!.emit("conversation:read", { conversationId: convId, messageId: msg3Id }, resolve);
    });
    if (!read3Res?.success) {
      throw new Error(`Failed to mark msg3 as read: ${JSON.stringify(read3Res)}`);
    }
    await new Promise((r) => setTimeout(r, 100));

    if (readEventsB.length !== 2) {
      throw new Error(`Expected 2 total read events for User B, got ${readEventsB.length}`);
    }
    if (readEventsB[1].lastReadMessageId !== msg3Id) {
      throw new Error(`Expected lastReadMessageId = ${msg3Id}, got ${readEventsB[1].lastReadMessageId}`);
    }
    console.log("  ✓ Real-time read receipt delivered for Msg 3");

    // 12. Leaving conversation stops active status
    console.log("12. Testing conversation:leave deactivates active status...");
    socketA.emit("conversation:leave", { conversationId: convId });
    await new Promise((r) => setTimeout(r, 100));

    // User B sends Msg 4
    const sendMsg4 = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenB}`,
      },
      body: JSON.stringify({ content: "Message 4 from User B" }),
    });
    const msg4Data = await sendMsg4.json();
    const msg4Id = msg4Data.message.id;

    // User A attempts read without active window
    socketA.emit("conversation:read", { conversationId: convId, messageId: msg4Id });
    await new Promise((r) => setTimeout(r, 200));

    if (readEventsB.length !== 2) {
      throw new Error("Read event emitted while user had left the conversation");
    }
    console.log("  ✓ Left conversation successfully prevented read receipts");

    console.log("\nAll 12 read-receipt verification checks PASSED successfully!");
  } finally {
    socketA?.disconnect();
    socketB?.disconnect();
    socketC?.disconnect();
    server.close();

    // Clean up test data
    console.log("Cleaning up test data...");
    if (convId) {
      try {
        await migrationDb.query("UPDATE public.conversation_participants SET last_read_message_id = NULL WHERE conversation_id = $1", [convId]);
        await migrationDb.query("DELETE FROM public.private_message_attachments WHERE message_id IN (SELECT id FROM public.private_messages WHERE conversation_id = $1)", [convId]);
        await migrationDb.query("DELETE FROM public.private_messages WHERE conversation_id = $1", [convId]);
        await migrationDb.query("DELETE FROM public.conversation_participants WHERE conversation_id = $1", [convId]);
        await migrationDb.query("DELETE FROM public.conversations WHERE id = $1", [convId]);
      } catch (cleanupErr) {
        console.error("Error during DB cleanup:", cleanupErr);
      }
    }
    if (userAId) await supabaseAdmin.auth.admin.deleteUser(userAId).catch(() => {});
    if (userBId) await supabaseAdmin.auth.admin.deleteUser(userBId).catch(() => {});
    if (userCId) await supabaseAdmin.auth.admin.deleteUser(userCId).catch(() => {});

    await migrationDb.end();
  }
}

run().catch((err) => {
  console.error("Verification failed with error:", err);
  process.exitCode = 1;
});
