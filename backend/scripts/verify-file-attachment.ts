import "dotenv/config";
import http from "http";
import { io as ClientSocket, Socket as ClientSocketType } from "socket.io-client";
import app from "../src/app.js";
import { initSocketServer } from "../src/realtime/socket.js";
import { supabaseAdmin, supabaseAuth } from "../src/lib/supabase.js";
import { migrationDb } from "../src/lib/migration-db.js";
import { CHAT_ATTACHMENTS_BUCKET, ensureChatAttachmentsBucket } from "../src/lib/storage.js";

async function run() {
  console.log("=== Starting Private Chat File Attachment & Real-time Delivery Verification ===");

  const server = http.createServer(app);
  initSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  await ensureChatAttachmentsBucket();

  const timestamp = Date.now();
  const emailA = `attach_a_${timestamp}@speake.test`;
  const emailB = `attach_b_${timestamp}@speake.test`;
  const emailC = `attach_c_${timestamp}@speake.test`;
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

  const uploadedPaths: string[] = [];

  try {
    // 1. Create test users
    console.log("1. Creating test users...");
    const createA = await supabaseAdmin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { username: `user_attach_a_${timestamp}` },
    });
    userAId = createA.data.user!.id;

    const createB = await supabaseAdmin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { username: `user_attach_b_${timestamp}` },
    });
    userBId = createB.data.user!.id;

    const createC = await supabaseAdmin.auth.admin.createUser({
      email: emailC,
      password,
      email_confirm: true,
      user_metadata: { username: `user_attach_c_${timestamp}` },
    });
    userCId = createC.data.user!.id;

    const loginA = await supabaseAuth.auth.signInWithPassword({ email: emailA, password });
    tokenA = loginA.data.session!.access_token;

    const loginB = await supabaseAuth.auth.signInWithPassword({ email: emailB, password });
    tokenB = loginB.data.session!.access_token;

    const loginC = await supabaseAuth.auth.signInWithPassword({ email: emailC, password });
    tokenC = loginC.data.session!.access_token;

    console.log("  ✓ Test users created and signed in");

    // 2. Seed conversation between User A and User B
    console.log("2. Seeding conversation between User A and User B...");
    const [u1, u2] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];
    const initialUpdatedAt = new Date(Date.now() - 3600 * 1000).toISOString();

    const convInsert = await migrationDb.query(
      `INSERT INTO public.conversations (user_one_id, user_two_id, created_at, updated_at)
       VALUES ($1, $2, $3, $3)
       RETURNING id`,
      [u1, u2, initialUpdatedAt],
    );
    convId = convInsert.rows[0].id;

    await migrationDb.query(
      `INSERT INTO public.conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)`,
      [convId, u1, u2],
    );
    console.log("  ✓ Conversation seeded:", convId);

    // 3. Connect Sockets for User A, User B, and User C
    console.log("3. Connecting Socket.IO clients for participants and unrelated user...");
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

    // Join conversation channels
    socketA.emit("conversation:join", { conversationId: convId });
    socketB.emit("conversation:join", { conversationId: convId });
    // User C attempts unauthorized join
    socketC.emit("conversation:join", { conversationId: convId });

    // Wait a brief tick for channel joins to process
    await new Promise((r) => setTimeout(r, 200));

    // Prepare message listener arrays
    const messagesA: any[] = [];
    const messagesB: any[] = [];
    const messagesC: any[] = [];

    socketA.on("conversation:message", (data) => messagesA.push(data));
    socketB.on("conversation:message", (data) => messagesB.push(data));
    socketC.on("conversation:message", (data) => messagesC.push(data));

    // 4. Validation Checks: Empty payload rejection
    console.log("4. Testing empty payload rejection...");
    const emptyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenA}` },
      body: new FormData(), // empty form data
    });
    if (emptyRes.status !== 400) {
      throw new Error(`Expected 400 for empty form, got ${emptyRes.status}`);
    }
    console.log("  ✓ Empty message without text and image rejected with 400");

    // 5. Validation Checks: Unsupported file type
    console.log("5. Testing unsupported file type rejection...");
    const badFileForm = new FormData();
    badFileForm.append("content", "Testing invalid file");
    badFileForm.append(
      "image",
      new Blob(["this is a text file disguised as pdf"], { type: "application/pdf" }),
      "test.pdf",
    );
    const badFileRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenA}` },
      body: badFileForm,
    });
    if (badFileRes.status !== 400) {
      throw new Error(`Expected 400 for invalid file type, got ${badFileRes.status}`);
    }
    console.log("  ✓ Unsupported file type rejected with 400");

    // 6. Validation Checks: Oversized file (> 5 MB)
    console.log("6. Testing oversized file rejection (> 5 MB)...");
    const hugeBuffer = new Uint8Array(6 * 1024 * 1024); // 6 MB
    const hugeForm = new FormData();
    hugeForm.append(
      "image",
      new Blob([hugeBuffer], { type: "image/png" }),
      "huge.png",
    );
    const hugeRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenA}` },
      body: hugeForm,
    });
    if (hugeRes.status !== 400) {
      throw new Error(`Expected 400 for oversized file, got ${hugeRes.status}`);
    }
    console.log("  ✓ Oversized file rejected with 400");

    // 7. Non-participant User C send rejection
    console.log("7. Testing non-participant send rejection...");
    const forbiddenForm = new FormData();
    forbiddenForm.append("content", "Unauthorized send attempt");
    const forbiddenRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenC}` },
      body: forbiddenForm,
    });
    if (forbiddenRes.status !== 403) {
      throw new Error(`Expected 403 for non-participant, got ${forbiddenRes.status}`);
    }
    console.log("  ✓ Non-participant rejected with 403");

    // 8. Text-only message sending & Realtime event delivery
    console.log("8. Testing text-only message send and real-time delivery...");
    const textForm = new FormData();
    textForm.append("content", "Hello from User A (text-only)");
    const textRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenA}` },
      body: textForm,
    });
    if (textRes.status !== 201) {
      throw new Error(`Expected 201, got ${textRes.status}`);
    }
    const textBody = await textRes.json();
    if (textBody.message.content !== "Hello from User A (text-only)" || textBody.message.attachment !== null) {
      throw new Error("Text-only message payload mismatch");
    }

    // Wait for socket broadcast
    await new Promise((r) => setTimeout(r, 200));

    if (messagesA.length !== 1 || messagesB.length !== 1) {
      throw new Error(`Expected Socket delivery to A and B. A: ${messagesA.length}, B: ${messagesB.length}`);
    }
    if (messagesC.length !== 0) {
      throw new Error(`User C leaked message! C count: ${messagesC.length}`);
    }
    console.log("  ✓ Text-only message sent, received by both participants, excluded unrelated user");

    // 9. Image-only message sending & Storage upload
    console.log("9. Testing image-only message send, Supabase Storage upload, and real-time delivery...");
    // 1x1 transparent PNG binary
    const pngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1,
      0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 11, 73, 68, 65, 84,
      120, 1, 99, 96, 0, 0, 0, 2, 0, 1, 229, 39, 188, 51, 0, 0, 0, 0, 73, 69, 78,
      68, 174, 66, 96, 130,
    ]);
    const imageOnlyForm = new FormData();
    imageOnlyForm.append(
      "image",
      new Blob([pngBytes], { type: "image/png" }),
      "test.png",
    );

    const imgOnlyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenB}` },
      body: imageOnlyForm,
    });
    if (imgOnlyRes.status !== 201) {
      const errText = await imgOnlyRes.text();
      throw new Error(`Expected 201 for image-only, got ${imgOnlyRes.status}: ${errText}`);
    }
    const imgOnlyBody = await imgOnlyRes.json();
    const imgMsg = imgOnlyBody.message;

    if (imgMsg.content !== null) {
      throw new Error(`Expected null content for image-only message, got: ${imgMsg.content}`);
    }
    if (!imgMsg.attachment || !imgMsg.attachment.storagePath) {
      throw new Error("Missing attachment in image-only message response");
    }
    uploadedPaths.push(imgMsg.attachment.storagePath);

    // Verify storage object was actually created in Supabase Storage
    const { data: downloadData, error: downloadError } = await supabaseAdmin.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .download(imgMsg.attachment.storagePath);

    if (downloadError || !downloadData) {
      throw new Error(`Failed to download attachment from storage: ${downloadError?.message}`);
    }

    // Verify attachment table in PostgreSQL
    const attDbCheck = await migrationDb.query(
      "SELECT * FROM public.private_message_attachments WHERE message_id = $1",
      [imgMsg.id],
    );
    if (attDbCheck.rows.length !== 1) {
      throw new Error("Attachment metadata not found in database");
    }

    // Wait for socket broadcast
    await new Promise((r) => setTimeout(r, 200));

    if (messagesA.length !== 2 || messagesB.length !== 2) {
      throw new Error("Image-only message not delivered to both sockets");
    }
    if (messagesC.length !== 0) {
      throw new Error("Unauthorized user received image-only message!");
    }
    console.log("  ✓ Image-only message stored in Supabase Storage, metadata in PostgreSQL, delivered via Socket.IO");

    // 10. Text + Image message sending
    console.log("10. Testing text + image message send...");
    const textAndImageForm = new FormData();
    textAndImageForm.append("content", "Here is a photo!");
    textAndImageForm.append(
      "image",
      new Blob([pngBytes], { type: "image/png" }),
      "photo.png",
    );
    const textAndImgRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: "POST",
      headers: { Cookie: `speake_access_token=${tokenA}` },
      body: textAndImageForm,
    });
    if (textAndImgRes.status !== 201) {
      throw new Error(`Expected 201 for text+image, got ${textAndImgRes.status}`);
    }
    const textAndImgBody = await textAndImgRes.json();
    const comboMsg = textAndImgBody.message;

    if (comboMsg.content !== "Here is a photo!" || !comboMsg.attachment) {
      throw new Error("Combo message content or attachment missing");
    }
    uploadedPaths.push(comboMsg.attachment.storagePath);

    // Wait for socket broadcast
    await new Promise((r) => setTimeout(r, 200));

    if (messagesA.length !== 3 || messagesB.length !== 3) {
      throw new Error("Text+image message not delivered to both sockets");
    }
    if (messagesC.length !== 0) {
      throw new Error("Unauthorized user received text+image message!");
    }
    console.log("  ✓ Text + image message successfully stored and delivered");

    // 11. Verify atomic conversations.updated_at update
    console.log("11. Verifying atomic conversations.updated_at update...");
    const convCheck = await migrationDb.query(
      "SELECT updated_at FROM public.conversations WHERE id = $1",
      [convId],
    );
    const currentUpdatedAt = new Date(convCheck.rows[0].updated_at).getTime();
    const lastMsgCreatedAt = new Date(comboMsg.createdAt).getTime();
    if (Math.abs(currentUpdatedAt - lastMsgCreatedAt) > 1000) {
      throw new Error("updated_at was not updated atomically on conversations table");
    }
    console.log("  ✓ conversations.updated_at updated atomically to latest message timestamp");

    // 12. Verify Conversation List and Message History handle the new messages
    console.log("12. Verifying existing List and History APIs with images...");
    const historyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const historyBody = await historyRes.json();
    if (historyBody.messages.length !== 3) {
      throw new Error(`Expected 3 messages in history, got ${historyBody.messages.length}`);
    }
    // Verify image-only message (index 1) has null content and attachment
    if (historyBody.messages[1].content !== null || !historyBody.messages[1].attachment) {
      throw new Error("History failed to represent image-only message properly");
    }

    const listRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const listBody = await listRes.json();
    if (listBody.conversations[0].lastMessage.id !== comboMsg.id) {
      throw new Error("Conversation list lastMessage does not match comboMsg");
    }
    if (listBody.conversations[0].lastMessage.hasAttachment !== true) {
      throw new Error("Conversation list lastMessage.hasAttachment is false");
    }
    console.log("  ✓ Message history and conversation list APIs return image metadata properly");

    console.log("\n>>> ALL PRIVATE CHAT FILE ATTACHMENT & REAL-TIME TESTS PASSED! <<<");
  } finally {
    console.log("Cleaning up test resources...");
    if (socketA) socketA.disconnect();
    if (socketB) socketB.disconnect();
    if (socketC) socketC.disconnect();

    // Remove uploaded files from Supabase Storage
    if (uploadedPaths.length > 0) {
      await supabaseAdmin.storage.from(CHAT_ATTACHMENTS_BUCKET).remove(uploadedPaths);
    }

    if (convId) {
      await migrationDb.query(
        "DELETE FROM public.private_message_attachments WHERE message_id IN (SELECT id FROM public.private_messages WHERE conversation_id = $1)",
        [convId],
      );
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
