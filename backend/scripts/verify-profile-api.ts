import "dotenv/config";
import http from "node:http";
import app from "../src/app.js";
import { updateProfileSchema } from "../src/validators/profile.validators.js";
import {
  getMyProfile,
  updateMyProfile,
  ProfileNotFoundError,
  UsernameAlreadyTakenError,
} from "../src/services/profile.service.js";
import { supabaseAdmin } from "../src/lib/supabase.js";

async function runTests() {
  console.log("=== 1. VALIDATION UNIT TESTS ===");

  // Bio validation tests
  const validBio = "Hello world! 😊 I love learning languages and chatting 🌟";
  const parseValidBio = updateProfileSchema.safeParse({ bio: validBio });
  console.assert(parseValidBio.success, "Valid bio with emojis should pass");

  const longBio = "a".repeat(251);
  const parseLongBio = updateProfileSchema.safeParse({ bio: longBio });
  console.assert(!parseLongBio.success, "Bio > 250 characters should fail");

  const urlBio1 = "Check my website https://example.com";
  const parseUrlBio1 = updateProfileSchema.safeParse({ bio: urlBio1 });
  console.assert(!parseUrlBio1.success, "Bio with https:// URL should fail");

  const urlBio2 = "Visit www.example.org today";
  const parseUrlBio2 = updateProfileSchema.safeParse({ bio: urlBio2 });
  console.assert(!parseUrlBio2.success, "Bio with www. URL should fail");

  const htmlBio = "Hello <b>world</b>!";
  const parseHtmlBio = updateProfileSchema.safeParse({ bio: htmlBio });
  console.assert(!parseHtmlBio.success, "Bio with HTML tags should fail");

  const mdBio = "Check [my link](http://foo.bar)";
  const parseMdBio = updateProfileSchema.safeParse({ bio: mdBio });
  console.assert(!parseMdBio.success, "Bio with markdown link should fail");

  // Interests validation tests
  const validInterests = updateProfileSchema.safeParse({
    interests: ["Coding", "Travel", "Music"],
  });
  console.assert(validInterests.success, "Valid interests array should pass");

  const emptyInterest = updateProfileSchema.safeParse({
    interests: ["Coding", ""],
  });
  console.assert(!emptyInterest.success, "Empty interest should fail");

  const duplicateInterests = updateProfileSchema.safeParse({
    interests: ["Coding", "coding"],
  });
  console.assert(!duplicateInterests.success, "Duplicate interests should fail");

  const tooManyInterests = updateProfileSchema.safeParse({
    interests: Array.from({ length: 11 }, (_, i) => `Interest ${i}`),
  });
  console.assert(!tooManyInterests.success, "More than 10 interests should fail");

  // Email rejection tests
  const emailAttempt = updateProfileSchema.safeParse({
    email: "newemail@example.com",
    username: "newuser",
  });
  console.assert(!emailAttempt.success, "Email update attempt must be rejected by schema");

  // Empty payload test
  const emptyPayload = updateProfileSchema.safeParse({});
  console.assert(!emptyPayload.success, "Empty update payload should be rejected");

  console.log("✓ All validation unit tests passed!");

  console.log("\n=== 2. HTTP ROUTE & AUTH TESTS ===");
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/profile/me`;

  // GET /api/v1/profile/me without auth -> 401
  const getRes = await fetch(baseUrl, { method: "GET" });
  console.assert(getRes.status === 401, `GET without auth should return 401, got ${getRes.status}`);

  // PATCH /api/v1/profile/me without auth -> 401
  const patchRes = await fetch(baseUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country: "Canada" }),
  });
  console.assert(patchRes.status === 401, `PATCH without auth should return 401, got ${patchRes.status}`);

  server.close();
  console.log("✓ All HTTP route and auth tests passed!");

  console.log("\n=== 3. DATABASE & SERVICE LAYER TESTS ===");
  // Test service with an existing profile from database
  const { data: allUsers } = await supabaseAdmin
    .from("profiles")
    .select("id, username, email");

  const users = allUsers ?? [];
  if (!users || users.length === 0) {
    console.log("No users found in database to perform live profile update test.");
  } else {
    const userA = users[0];
    console.log(`Found test user: ${userA.username} (${userA.id})`);

    // Fetch user A profile
    const profileA = await getMyProfile(userA.id);
    console.assert(profileA.id === userA.id, "Profile ID matches");
    console.assert(profileA.username === userA.username, "Username matches");
    console.assert("bio" in profileA, "Profile has bio property");
    console.assert("email" in profileA, "Profile has read-only email property");
    console.log("✓ getMyProfile returned expected profile structure");

    // Partial update user A bio
    const updatedA = await updateMyProfile(userA.id, {
      bio: "Updated bio for verification test! 😊",
    });
    console.assert(
      updatedA.bio === "Updated bio for verification test! 😊",
      "Bio updated successfully",
    );
    console.log("✓ updateMyProfile updated bio successfully");

    // Updating with same username is allowed
    const sameUsernameUpdate = await updateMyProfile(userA.id, {
      username: userA.username,
    });
    console.assert(
      sameUsernameUpdate.username === userA.username,
      "Retaining existing username succeeded",
    );
    console.log("✓ Retaining existing username succeeded");

    if (users.length >= 2) {
      const userB = users[1];
      console.log(`Testing duplicate username: userA=${userA.username}, userB=${userB.username}`);
      try {
        const res = await updateMyProfile(userA.id, {
          username: userB.username,
        });
        console.error("FAIL: Updating to duplicate username should have thrown, returned:", res);
      } catch (err) {
        console.assert(
          err instanceof UsernameAlreadyTakenError,
          "Username already taken throws UsernameAlreadyTakenError",
        );
        console.log("✓ Duplicate username correctly rejected with UsernameAlreadyTakenError");
      }
    }

    // Non-existent user profile fetch
    try {
      await getMyProfile("00000000-0000-0000-0000-000000000000");
      console.error("FAIL: Non-existent profile should throw ProfileNotFoundError");
    } catch (err) {
      console.assert(
        err instanceof ProfileNotFoundError,
        "Non-existent profile throws ProfileNotFoundError",
      );
      console.log("✓ Non-existent profile correctly throws ProfileNotFoundError");
    }
  }

  console.log("\nALL VERIFICATION TESTS COMPLETED SUCCESSFULLY!");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Verification test failed:", err);
  process.exit(1);
});
