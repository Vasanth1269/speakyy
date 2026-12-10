import "dotenv/config";
import http from "http";
import app from "../src/app.js";
import { supabaseAdmin, supabaseAuth } from "../src/lib/supabase.js";
import { migrationDb } from "../src/lib/migration-db.js";

async function runVerification() {
  console.log("=== Starting Private Chat APIs Verification ===");

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const timestamp = Date.now();
  const emailA = `test_chat_a_${timestamp}@speake.test`;
  const emailB = `test_chat_b_${timestamp}@speake.test`;
  const emailC = `test_chat_c_${timestamp}@speake.test`;
  const password = "TestPassword123!";

  let userAId = "";
  let userBId = "";
  let userCId = "";
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let convId = "";

  try {
    // 1. Test unauthenticated calls
    console.log("1. Testing unauthenticated requests...");
    const unauthConvRes = await fetch(`${baseUrl}/api/v1/conversations`);
    if (unauthConvRes.status !== 401) {
      throw new Error(`Expected 401 for unauth conversations, got ${unauthConvRes.status}`);
    }

    const unauthMsgRes = await fetch(
      `${baseUrl}/api/v1/conversations/00000000-0000-0000-0000-000000000000/messages`,
    );
    if (unauthMsgRes.status !== 401) {
      throw new Error(`Expected 401 for unauth messages, got ${unauthMsgRes.status}`);
    }
    console.log("  ✓ Unauthenticated requests rejected with 401");

    // 2. Create test users in Auth & Profiles
    console.log("2. Creating test users...");
    const createA = await supabaseAdmin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { username: `user_a_${timestamp}` },
    });
    userAId = createA.data.user!.id;

    const createB = await supabaseAdmin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { username: `user_b_${timestamp}` },
    });
    userBId = createB.data.user!.id;

    const createC = await supabaseAdmin.auth.admin.createUser({
      email: emailC,
      password,
      email_confirm: true,
      user_metadata: { username: `user_c_${timestamp}` },
    });
    userCId = createC.data.user!.id;

    // Sign in to obtain access tokens
    const loginA = await supabaseAuth.auth.signInWithPassword({ email: emailA, password });
    tokenA = loginA.data.session!.access_token;

    const loginB = await supabaseAuth.auth.signInWithPassword({ email: emailB, password });
    tokenB = loginB.data.session!.access_token;

    const loginC = await supabaseAuth.auth.signInWithPassword({ email: emailC, password });
    tokenC = loginC.data.session!.access_token;

    console.log("  ✓ Test users created and signed in");

    // 3. User with no conversations
    console.log("3. Testing empty conversations list...");
    const emptyRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    if (emptyRes.status !== 200) {
      throw new Error(`Expected 200, got ${emptyRes.status}`);
    }
    const emptyBody = await emptyRes.json();
    if (!Array.isArray(emptyBody.conversations) || emptyBody.conversations.length !== 0) {
      throw new Error(`Expected empty conversations array, got ${JSON.stringify(emptyBody)}`);
    }
    console.log("  ✓ Empty conversations returned []");

    // 4. Seed conversation between User A and User B
    console.log("4. Seeding conversation and messages...");
    const [u1, u2] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    const convInsert = await migrationDb.query(
      `INSERT INTO public.conversations (user_one_id, user_two_id, created_at, updated_at)
       VALUES ($1, $2, NOW() - INTERVAL '10 minutes', NOW() - INTERVAL '1 minute')
       RETURNING id`,
      [u1, u2],
    );
    convId = convInsert.rows[0].id;

    await migrationDb.query(
      `INSERT INTO public.conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)`,
      [convId, u1, u2],
    );

    // Message 1: User A sends text message
    const msg1Res = await migrationDb.query(
      `INSERT INTO public.private_messages (conversation_id, sender_id, content, created_at)
       VALUES ($1, $2, $3, NOW() - INTERVAL '5 minutes')
       RETURNING id`,
      [convId, userAId, "Hello from User A"],
    );
    const msg1Id = msg1Res.rows[0].id;

    // Message 2: User B sends image-only message (null content)
    const msg2Res = await migrationDb.query(
      `INSERT INTO public.private_messages (conversation_id, sender_id, content, created_at)
       VALUES ($1, $2, NULL, NOW() - INTERVAL '3 minutes')
       RETURNING id`,
      [convId, userBId],
    );
    const msg2Id = msg2Res.rows[0].id;
    await migrationDb.query(
      `INSERT INTO public.private_message_attachments (message_id, storage_path, mime_type, file_size_bytes)
       VALUES ($1, 'chat/photo.jpg', 'image/jpeg', 2048)`,
      [msg2Id],
    );

    // Message 3: User A sends text + image message
    const msg3Res = await migrationDb.query(
      `INSERT INTO public.private_messages (conversation_id, sender_id, content, created_at)
       VALUES ($1, $2, $3, NOW() - INTERVAL '1 minute')
       RETURNING id`,
      [convId, userAId, "Check out this image!"],
    );
    const msg3Id = msg3Res.rows[0].id;
    await migrationDb.query(
      `INSERT INTO public.private_message_attachments (message_id, storage_path, mime_type, file_size_bytes)
       VALUES ($1, 'chat/photo2.png', 'image/png', 4096)`,
      [msg3Id],
    );

    console.log("  ✓ Seeded 3 messages (text-only, image-only, text+image)");

    // 5. Test Conversation List for User A
    console.log("5. Testing conversation list for User A...");
    const listRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    if (listRes.status !== 200) {
      throw new Error(`Expected 200, got ${listRes.status}`);
    }
    const listBody = await listRes.json();
    if (listBody.conversations.length !== 1) {
      throw new Error(`Expected 1 conversation, got ${listBody.conversations.length}`);
    }
    const conv = listBody.conversations[0];
    if (conv.id !== convId) {
      throw new Error(`Expected conv id ${convId}, got ${conv.id}`);
    }
    if (conv.otherParticipant.id !== userBId) {
      throw new Error(`Expected otherParticipant ${userBId}, got ${conv.otherParticipant.id}`);
    }
    if (conv.lastMessage.id !== msg3Id) {
      throw new Error(`Expected lastMessage ${msg3Id}, got ${conv.lastMessage.id}`);
    }
    if (conv.lastMessage.hasAttachment !== true) {
      throw new Error("Expected lastMessage.hasAttachment to be true");
    }
    if (conv.lastMessage.content !== "Check out this image!") {
      throw new Error(`Unexpected lastMessage.content: ${conv.lastMessage.content}`);
    }
    console.log("  ✓ Conversation list returns correct participant, lastMessage, and preview");

    // 6. Test Message History for User A
    console.log("6. Testing message history retrieval...");
    const msgsRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    if (msgsRes.status !== 200) {
      throw new Error(`Expected 200, got ${msgsRes.status}`);
    }
    const msgsBody = await msgsRes.json();
    if (msgsBody.messages.length !== 3) {
      throw new Error(`Expected 3 messages, got ${msgsBody.messages.length}`);
    }
    // Verify oldest to newest order: msg1, msg2, msg3
    if (msgsBody.messages[0].id !== msg1Id || msgsBody.messages[1].id !== msg2Id || msgsBody.messages[2].id !== msg3Id) {
      throw new Error("Messages not in oldest-to-newest order");
    }
    // Verify image-only message handling (msg2 content is null, attachment present)
    if (msgsBody.messages[1].content !== null || !msgsBody.messages[1].attachment) {
      throw new Error("Image-only message did not return null content and attachment");
    }
    console.log("  ✓ Message history returns in oldest-to-newest order with attachments");

    // 7. Test Cursor Pagination (limit=2)
    console.log("7. Testing cursor pagination (limit=2)...");
    const page1Res = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages?limit=2`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    const page1Body = await page1Res.json();
    if (page1Body.messages.length !== 2) {
      throw new Error(`Expected 2 messages in page 1, got ${page1Body.messages.length}`);
    }
    // Page 1 has newest 2 messages: msg2, msg3
    if (page1Body.messages[0].id !== msg2Id || page1Body.messages[1].id !== msg3Id) {
      throw new Error("Page 1 should have msg2 and msg3");
    }
    if (!page1Body.nextCursor) {
      throw new Error("Expected nextCursor on page 1");
    }

    // Page 2 using nextCursor
    const page2Res = await fetch(
      `${baseUrl}/api/v1/conversations/${convId}/messages?limit=2&cursor=${page1Body.nextCursor}`,
      { headers: { Cookie: `speake_access_token=${tokenA}` } },
    );
    const page2Body = await page2Res.json();
    if (page2Body.messages.length !== 1) {
      throw new Error(`Expected 1 message in page 2, got ${page2Body.messages.length}`);
    }
    if (page2Body.messages[0].id !== msg1Id) {
      throw new Error(`Expected msg1 in page 2, got ${page2Body.messages[0].id}`);
    }
    if (page2Body.nextCursor !== null) {
      throw new Error("Expected nextCursor to be null on last page");
    }
    console.log("  ✓ Cursor pagination loads older messages without duplicates");

    // 8. Test Authorization & Invalid Input
    console.log("8. Testing authorization and invalid input...");
    // Invalid UUID
    const invalidUuidRes = await fetch(`${baseUrl}/api/v1/conversations/not-a-valid-uuid/messages`, {
      headers: { Cookie: `speake_access_token=${tokenA}` },
    });
    if (invalidUuidRes.status !== 400) {
      throw new Error(`Expected 400 for invalid UUID, got ${invalidUuidRes.status}`);
    }

    // Non-existent conversation
    const notFoundRes = await fetch(
      `${baseUrl}/api/v1/conversations/00000000-0000-0000-0000-000000000000/messages`,
      { headers: { Cookie: `speake_access_token=${tokenA}` } },
    );
    if (notFoundRes.status !== 404) {
      throw new Error(`Expected 404 for non-existent conversation, got ${notFoundRes.status}`);
    }

    // Non-participant User C
    const forbiddenRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Cookie: `speake_access_token=${tokenC}` },
    });
    if (forbiddenRes.status !== 403) {
      throw new Error(`Expected 403 for unauthorized participant, got ${forbiddenRes.status}`);
    }

    // Invalid cursor
    const invalidCursorRes = await fetch(
      `${baseUrl}/api/v1/conversations/${convId}/messages?cursor=invalid_base64_not_json`,
      { headers: { Cookie: `speake_access_token=${tokenA}` } },
    );
    if (invalidCursorRes.status !== 400) {
      throw new Error(`Expected 400 for invalid cursor, got ${invalidCursorRes.status}`);
    }
    console.log("  ✓ Invalid UUID (400), 404, 403, and invalid cursor (400) verified");

    console.log("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<");
  } finally {
    console.log("Cleaning up test resources...");
    if (convId) {
      await migrationDb.query("DELETE FROM public.private_message_attachments WHERE message_id IN (SELECT id FROM public.private_messages WHERE conversation_id = $1)", [convId]);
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

runVerification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
