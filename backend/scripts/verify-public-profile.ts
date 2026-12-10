import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });

const { default: app } = await import("../src/app.js");
const { supabaseAdmin } = await import("../src/lib/supabase.js");
const { publicProfileUserIdParamSchema } = await import(
  "../src/validators/profile.validators.js"
);
const { getPublicProfileById, ProfileNotFoundError } = await import(
  "../src/services/profile.service.js"
);

const ALLOWED_PUBLIC_KEYS = [
  "id",
  "username",
  "profile_image",
  "country",
  "bio",
  "native_language",
  "learning_language",
  "level",
  "interests",
].sort();

function testValidators() {
  console.log("=== 1. VALIDATOR UNIT TESTS ===");

  const valid = publicProfileUserIdParamSchema.safeParse({
    userId: "550e8400-e29b-41d4-a716-446655440000",
  });
  assert.ok(valid.success, "Valid UUID userId should pass");

  for (const badId of ["not-a-uuid", "123", "", "me"]) {
    const res = publicProfileUserIdParamSchema.safeParse({ userId: badId });
    assert.ok(!res.success, `Invalid userId ${JSON.stringify(badId)} should fail`);
  }

  console.log("✓ Validator unit tests passed!");
}

async function runIntegrationTests() {
  console.log("\n=== 2. HTTP & DATABASE INTEGRATION TESTS ===");
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const password = "VerifyPublicProfile!123";
  const createdUserIds: string[] = [];
  const server = http.createServer(app);

  try {
    const viewerUsername = `verify_viewer_${suffix}`;
    const targetUsername = `verify_target_${suffix}`;

    const { data: viewerAuth, error: viewerErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: `${viewerUsername}@example.com`,
        password,
        email_confirm: true,
        user_metadata: { username: viewerUsername },
      });
    if (viewerErr || !viewerAuth.user) {
      throw new Error(`Failed creating viewer user: ${viewerErr?.message}`);
    }
    createdUserIds.push(viewerAuth.user.id);

    const { data: targetAuth, error: targetErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: `${targetUsername}@example.com`,
        password,
        email_confirm: true,
        user_metadata: { username: targetUsername },
      });
    if (targetErr || !targetAuth.user) {
      throw new Error(`Failed creating target user: ${targetErr?.message}`);
    }
    createdUserIds.push(targetAuth.user.id);

    const { error: updateErr } = await supabaseAdmin
      .from("profiles")
      .update({
        country: "India",
        bio: "Hello from public profile test",
        native_language: "Tamil",
        learning_language: "English",
        level: "intermediate",
        interests: ["Music", "Travel"],
        onboarding_completed: true,
      })
      .eq("id", targetAuth.user.id);
    if (updateErr) {
      throw new Error(`Failed updating target profile: ${updateErr.message}`);
    }

    // Service-level tests
    const serviceProfile = await getPublicProfileById(targetAuth.user.id);
    assert.deepEqual(Object.keys(serviceProfile).sort(), ALLOWED_PUBLIC_KEYS);
    assert.equal(serviceProfile.id, targetAuth.user.id);
    assert.equal(serviceProfile.username, targetUsername);
    assert.equal(serviceProfile.country, "India");
    assert.equal(serviceProfile.bio, "Hello from public profile test");
    assert.equal(serviceProfile.native_language, "Tamil");
    assert.equal(serviceProfile.learning_language, "English");
    assert.equal(serviceProfile.level, "intermediate");
    assert.deepEqual(serviceProfile.interests, ["Music", "Travel"]);
    assert.ok(!("email" in serviceProfile), "email must not be present");
    assert.ok(
      !("onboarding_completed" in serviceProfile),
      "onboarding_completed must not be present",
    );

    await assert.rejects(
      () => getPublicProfileById("00000000-0000-0000-0000-000000000000"),
      ProfileNotFoundError,
    );

    // HTTP tests
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;

    // 1. Unauthenticated access -> 401
    const unauthRes = await fetch(`${baseUrl}/profile/${targetAuth.user.id}`);
    assert.equal(unauthRes.status, 401, "Unauthenticated request returns 401");

    // Login as viewer
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `${viewerUsername}@example.com`,
        password,
      }),
    });
    assert.equal(loginRes.status, 200, "Viewer login should succeed");
    const cookieHeader = loginRes.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

    // 2. Authenticated access to target public profile -> 200 & public fields only
    const publicRes = await fetch(`${baseUrl}/profile/${targetAuth.user.id}`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(publicRes.status, 200, "Valid public profile returns 200");
    const publicBody = (await publicRes.json()) as {
      data: Record<string, unknown>;
    };
    assert.deepEqual(
      Object.keys(publicBody.data).sort(),
      ALLOWED_PUBLIC_KEYS,
      "Response contains only approved public fields",
    );
    assert.equal(publicBody.data.id, targetAuth.user.id);
    assert.equal(publicBody.data.username, targetUsername);

    // 3. Invalid user ID -> 400
    const invalidRes = await fetch(`${baseUrl}/profile/not-a-uuid`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(invalidRes.status, 400, "Invalid userId returns 400");

    // 4. Non-existent user ID -> 404
    const notFoundRes = await fetch(
      `${baseUrl}/profile/00000000-0000-0000-0000-000000000000`,
      { headers: { Cookie: cookieHeader } },
    );
    assert.equal(notFoundRes.status, 404, "Non-existent profile returns 404");

    // 5. Existing /profile/me still works and is not intercepted by /:userId
    const meRes = await fetch(`${baseUrl}/profile/me`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(meRes.status, 200, "/profile/me still returns 200");
    const meBody = (await meRes.json()) as {
      data: Record<string, unknown>;
    };
    assert.equal(meBody.data.id, viewerAuth.user.id);
    assert.equal(
      meBody.data.email,
      `${viewerUsername}@example.com`,
      "/profile/me still returns private email field",
    );

    console.log("✓ HTTP and database integration tests passed!");
  } finally {
    server.close();
    if (createdUserIds.length > 0) {
      await supabaseAdmin.from("profiles").delete().in("id", createdUserIds);
      for (const id of createdUserIds) {
        await supabaseAdmin.auth.admin.deleteUser(id);
      }
    }
  }
}

async function main() {
  testValidators();
  await runIntegrationTests();
  console.log("\nALL PUBLIC PROFILE API VERIFICATION TESTS PASSED!");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
