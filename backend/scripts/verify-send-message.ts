import "dotenv/config";
import http from "http";
import app from "../src/app.js";
import { supabaseAdmin, supabaseAuth } from "../src/lib/supabase.js";
import { migrationDb } from "../src/lib/migration-db.js";

async function run() {
  console.log("=== Starting Private Message Sending API Verification ===");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const timestamp = Date.now();
  const emailA = `send_test_a_${timestamp}@speake.test`;
  const emailB = `send_test_b_${timestamp}@speake.test`;
  const emailC = `send_test_c_${timestamp}@speake.test`;
  const password = "TestPassword123!";

  let userAId = "";
  let userBId = "";
  let userCId = "";
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let convId = "";

  try {
    // 1. Unauthenticated request
    console.log("1. Testing unauthenticated POST...");
    const unauthRes = await fetch(
      `${baseUrl}/api/v1/conversations/00000000-0000-0000-0000-000000000000/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Hello" }),
      },
    );
    if (unauthRes.status !== 401) {
      throw new Error(`Expected 401, got ${unauthRes.status}`);
    }
    console.log("  ✓ Unauthenticated POST rejected with 401");

    // 2. Create test users
    console.log("2. Creating test users...");
    const createA = await supabaseAdmin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { username: `user_send_a_${timestamp}` },
    });
    userAId = createA.data.user!.id;

    const createB = await supabaseAdmin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { username: `user_send_b_${timestamp}` },
    });
    userBId = createB.data.user!.id;

    const createC = await supabaseAdmin.auth.admin.createUser({
      email: emailC,
      password,
      email_confirm: true,
      user_metadata: { username: `user_send_c_${timestamp}` },
    });
    userCId = createC.data.user!.id;

    const loginA = await supabaseAuth.auth.signInWithPassword({ email: emailA, password });
    tokenA = loginA.data.session!.access_token;

    const loginB = await supabaseAuth.auth.signInWithPassword({ email: emailB, password });
    tokenB = loginB.data.session!.access_token;

    const loginC = await supabaseAuth.auth.signInWithPassword({ email: emailC, password });
    tokenC = loginC.data.session!.access_token;
    console.log("  ✓ Test users created and signed in");

    // 3. Seed conversation
    console.log("3. Seeding conversation between User A and User B...");
    const [u1, u2] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    // Seed conversation with an initial updated_at 1 hour in the past
    const initialUpdatedAt = new Date(Date.now() - 3600 * 1000).toISOString();
    const convInsert = await migrationDb.query(
      `INSERT INTO public.conversations (user_one_id, user_two_id, created_at, updated_at)
       VALUES ($1, $2, $3, $3)
       RETURNING id, updated_at`,
      [u1, u2, initialUpdatedAt],
    );
    convId = convInsert.rows[0].id;

    await migrationDb.query(
      `INSERT INTO public.conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)`,
      [convId, u1, u2],
    );
    console.log("  ✓ Conversation seeded with past updated_at:", initialUpdatedAt);

    // 4. Invalid input tests
    console.log("4. Testing invalid inputs...");
    // Invalid UUID
    const invalidIdRes = await fetch(`${baseUrl}/api/v1/conversations/not-a-uuid/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({ content: "Hello" }),
    });
    if (invalidIdRes.status !== 400) {
      throw new Error(`Expected 400 for invalid UUID, got ${invalidIdRes.status}`);
    }

    // Empty content
    const emptyContentRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({ content: "" }),
    });
    if (emptyContentRes.status !== 400) {
      throw new Error(`Expected 400 for empty content, got ${emptyContentRes.status}`);
    }

    // Whitespace-only content
    const whitespaceRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({ content: "   \n\t   " }),
    });
    if (whitespaceRes.status !== 400) {
      throw new Error(`Expected 400 for whitespace-only content, got ${whitespaceRes.status}`);
    }

    // Missing body
    const missingBodyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({}),
    });
    if (missingBodyRes.status !== 400) {
      throw new Error(`Expected 400 for missing content, got ${missingBodyRes.status}`);
    }
    console.log("  ✓ Invalid UUID and empty/whitespace bodies rejected with 400");

    // 5. Non-existent conversation
    console.log("5. Testing non-existent conversation...");
    const notFoundRes = await fetch(
      `${baseUrl}/api/v1/conversations/00000000-0000-0000-0000-000000000000/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `speake_access_token=${tokenA}`,
        },
        body: JSON.stringify({ content: "Hello" }),
      },
    );
    if (notFoundRes.status !== 404) {
      throw new Error(`Expected 404 for non-existent conv, got ${notFoundRes.status}`);
    }
    console.log("  ✓ Non-existent conversation rejected with 404");

    // 6. Non-participant User C
    console.log("6. Testing unauthorized non-participant User C...");
    const forbiddenRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenC}`,
      },
      body: JSON.stringify({ content: "I should not be here" }),
    });
    if (forbiddenRes.status !== 403) {
      throw new Error(`Expected 403 for non-participant, got ${forbiddenRes.status}`);
    }
    console.log("  ✓ Non-participant rejected with 403");

    // 7. Testing unauthorized keys / spoofing attempt in body
    console.log("7. Testing body spoofing / unrecognized key rejection...");
    const spoofAttemptRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({
        content: "Attempting to spoof sender",
        senderId: userBId,
      }),
    });
    if (spoofAttemptRes.status !== 400) {
      throw new Error(`Expected 400 for unrecognized keys, got ${spoofAttemptRes.status}`);
    }
    console.log("  ✓ Request with unauthorized/spoofed body keys rejected by strict schema (400)");

    // 8. Valid Participant User A sends message
    console.log("8. Testing message sending by valid participant User A...");
    const sendRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `speake_access_token=${tokenA}`,
      },
      body: JSON.stringify({
        content: "  Hello User B, this is User A!  ",
      }),
    });
    if (sendRes.status !== 201) {
      const errText = await sendRes.text();
      throw new Error(`Expected 201, got ${sendRes.status}: ${errText}`);
    }
    const sendBody = await sendRes.json();
    const createdMsg = sendBody.message;

    if (!createdMsg.id || !createdMsg.createdAt) {
      throw new Error("Created message missing ID or createdAt");
    }
    if (createdMsg.conversationId !== convId) {
      throw new Error(`Expected conversationId ${convId}, got ${createdMsg.conversationId}`);
    }
    // Verify senderId is User A (authenticated session), not spoofed User B
    if (createdMsg.senderId !== userAId) {
      throw new Error(`Spoofing succeeded! Expected senderId ${userAId}, got ${createdMsg.senderId}`);
    }
    // Verify content was trimmed
    if (createdMsg.content !== "Hello User B, this is User A!") {
      throw new Error(`Expected trimmed content, got: "${createdMsg.content}"`);
    }
    console.log("  ✓ Message created with 201, sender ID verified from session, content trimmed");

    // 8. Verify conversations.updated_at was updated atomically by trigger
    console.log("8. Verifying atomic updated_at update on conversations table...");
    const convCheck = await migrationDb.query(
      "SELECT updated_at FROM public.conversations WHERE id = $1",
      [convId],
    );
    const newUpdatedAt = new Date(convCheck.rows[0].updated_at).getTime();
    const oldUpdatedAt = new Date(initialUpdatedAt).getTime();
    const msgCreatedAt = new Date(createdMsg.createdAt).getTime();

    if (newUpdatedAt <= oldUpdatedAt) {
      throw new Error(`updated_at was not updated! Old: ${initialUpdatedAt}, New: ${convCheck.rows[0].updated_at}`);
    }
    if (Math.abs(newUpdatedAt - msgCreatedAt) > 1000) {
      throw new Error(`updated_at (${convCheck.rows[0].updated_at}) does not match msg created_at (${createdMsg.createdAt})`);
    }
    console.log("  ✓ conversations.updated_at updated atomically to message creation timestamp");

    // 9. Verify message appears in Message History and Conversation List
    console.log("9. Verifying message appears in existing list and history APIs...");
    const historyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const historyBody = await historyRes.json();
    if (historyBody.messages.length !== 1 || historyBody.messages[0].id !== createdMsg.id) {
      throw new Error("Message not found in message history");
    }

    const listRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const listBody = await listRes.json();
    if (listBody.conversations.length !== 1 || listBody.conversations[0].lastMessage.id !== createdMsg.id) {
      throw new Error("Message not reflected as lastMessage in conversations list");
    }
    console.log("  ✓ Message correctly reflected in conversation list and message history");

    console.log("\n>>> ALL PRIVATE MESSAGE SENDING TESTS PASSED! <<<");
  } finally {
    console.log("Cleaning up test resources...");
    if (convId) {
      await migrationDb.query("DELETE FROM public.private_messages WHERE conversation_id = $1", [convId]);
      await migrationDb.query("DELETE FROM public.conversation_participants WHERE conversation_id = $1", [convId]);
      await migrationDb.query("DELETE FROM public.conversations WHERE id = $1", [convId]);
    }
    if (userAId) await supabaseAdmin.auth.admin.deleteUser(userAId);
    if (userBId) await supabaseAdmin.auth.admin.deleteUser(userBId);
    if (userCId) await supabaseAdmin.auth.admin.deleteUser(userCId);
    await migrationDb.end();
    server.close();
  }
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
