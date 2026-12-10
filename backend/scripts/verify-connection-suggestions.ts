import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });

const { default: app } = await import("../src/app.js");
const { supabaseAdmin } = await import("../src/lib/supabase.js");
const { getConnectionSuggestionsQuerySchema } = await import(
  "../src/validators/connections.validators.js"
);
const { getConnectionSuggestionsForUser } = await import(
  "../src/services/connections.service.js"
);

function testValidators() {
  console.log("=== 1. VALIDATOR UNIT TESTS ===");

  const empty = getConnectionSuggestionsQuerySchema.safeParse({});
  assert.ok(empty.success, "Empty query should pass");
  assert.equal(empty.data.limit, undefined);
  assert.equal(empty.data.excludeUserId, undefined);

  const valid = getConnectionSuggestionsQuerySchema.safeParse({
    limit: "4",
    excludeUserId: "550e8400-e29b-41d4-a716-446655440000",
  });
  assert.ok(valid.success, "Valid limit and excludeUserId should pass");
  assert.equal(valid.data.limit, 4);
  assert.equal(
    valid.data.excludeUserId,
    "550e8400-e29b-41d4-a716-446655440000",
  );

  for (const badLimit of ["0", "-1", "abc", "4abc", "1.5", "", ["1", "2"]]) {
    const res = getConnectionSuggestionsQuerySchema.safeParse({
      limit: badLimit,
    });
    assert.ok(!res.success, `Invalid limit ${JSON.stringify(badLimit)} should fail`);
  }

  for (const badId of ["not-a-uuid", "", "12345", ["uuid"]]) {
    const res = getConnectionSuggestionsQuerySchema.safeParse({
      excludeUserId: badId,
    });
    assert.ok(
      !res.success,
      `Invalid excludeUserId ${JSON.stringify(badId)} should fail`,
    );
  }

  console.log("✓ Validator unit tests passed!");
}

interface TestUserSeed {
  key: string;
  username: string;
  nativeLanguage: string | null;
  learningLanguage: string | null;
}

async function runIntegrationTests() {
  console.log("\n=== 2. HTTP & DATABASE INTEGRATION TESTS ===");
  const runSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const createdUserIds: string[] = [];
  const password = "VerifyTestPass!123";

  const seeds: TestUserSeed[] = [
    {
      key: "me",
      username: `verify_me_${runSuffix}`,
      nativeLanguage: "__TestLang_Tamil__",
      learningLanguage: "__TestLang_English__",
    },
    {
      key: "mutualA",
      username: `verify_a_mutual_${runSuffix}`,
      nativeLanguage: "__TestLang_English__",
      learningLanguage: "__TestLang_Tamil__",
    },
    {
      key: "mutualB",
      username: `verify_b_mutual_${runSuffix}`,
      nativeLanguage: "__TestLang_English__",
      learningLanguage: "__TestLang_Tamil__",
    },
    {
      key: "oneSideNative",
      username: `verify_c_oneside_native_${runSuffix}`,
      nativeLanguage: "__TestLang_Tamil__",
      learningLanguage: "__TestLang_Hindi__",
    },
    {
      key: "oneSideTeacher",
      username: `verify_d_oneside_teacher_${runSuffix}`,
      nativeLanguage: "__TestLang_English__",
      learningLanguage: "__TestLang_Spanish__",
    },
    {
      key: "oneSideLearner",
      username: `verify_e_oneside_learner_${runSuffix}`,
      nativeLanguage: "__TestLang_Japanese__",
      learningLanguage: "__TestLang_Tamil__",
    },
    {
      key: "oneSideSameLearning",
      username: `verify_f_oneside_same_learning_${runSuffix}`,
      nativeLanguage: "__TestLang_French__",
      learningLanguage: "__TestLang_English__",
    },
    {
      key: "friendMutual",
      username: `verify_g_friend_${runSuffix}`,
      nativeLanguage: "__TestLang_English__",
      learningLanguage: "__TestLang_Tamil__",
    },
    {
      key: "unrelated",
      username: `verify_h_unrelated_${runSuffix}`,
      nativeLanguage: "__TestLang_German__",
      learningLanguage: "__TestLang_Korean__",
    },
    {
      key: "missingLang",
      username: `verify_i_missing_${runSuffix}`,
      nativeLanguage: null,
      learningLanguage: "__TestLang_English__",
    },
  ];

  const userIdByKey = new Map<string, string>();
  const server = http.createServer(app);

  try {
    for (const seed of seeds) {
      const email = `${seed.username}@example.com`;
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { username: seed.username },
      });
      if (error || !data.user) {
        throw new Error(`Failed creating test user ${seed.key}: ${error?.message}`);
      }
      createdUserIds.push(data.user.id);
      userIdByKey.set(seed.key, data.user.id);

      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .update({
          native_language: seed.nativeLanguage,
          learning_language: seed.learningLanguage,
          onboarding_completed: true,
        })
        .eq("id", data.user.id);

      if (profileError) {
        throw new Error(`Failed updating profile ${seed.key}: ${profileError.message}`);
      }
    }

    const meId = userIdByKey.get("me")!;
    const mutualAId = userIdByKey.get("mutualA")!;
    const mutualBId = userIdByKey.get("mutualB")!;
    const oneSideNativeId = userIdByKey.get("oneSideNative")!;
    const oneSideTeacherId = userIdByKey.get("oneSideTeacher")!;
    const oneSideLearnerId = userIdByKey.get("oneSideLearner")!;
    const oneSideSameLearningId = userIdByKey.get("oneSideSameLearning")!;
    const friendMutualId = userIdByKey.get("friendMutual")!;
    const unrelatedId = userIdByKey.get("unrelated")!;
    const missingLangId = userIdByKey.get("missingLang")!;

    // Create accepted friendship between `me` and `friendMutual`
    const userOneId = meId < friendMutualId ? meId : friendMutualId;
    const userTwoId = meId < friendMutualId ? friendMutualId : meId;
    const { error: friendshipError } = await supabaseAdmin
      .from("friendships")
      .insert({ user_one_id: userOneId, user_two_id: userTwoId });
    if (friendshipError) {
      throw new Error(`Failed creating friendship: ${friendshipError.message}`);
    }

    // Service-layer checks
    const allRes = await getConnectionSuggestionsForUser(meId);
    const allIds = allRes.suggestions.map((s) => s.id);

    assert.equal(new Set(allIds).size, allIds.length, "No duplicate users");
    assert.ok(!allIds.includes(meId), "Authenticated user excluded");
    assert.ok(!allIds.includes(friendMutualId), "Accepted friend excluded");
    assert.ok(!allIds.includes(unrelatedId), "Unrelated user excluded");
    assert.ok(!allIds.includes(missingLangId), "Missing-language user excluded");

    assert.deepEqual(
      allIds,
      [
        mutualAId,
        mutualBId,
        oneSideNativeId,
        oneSideTeacherId,
        oneSideLearnerId,
        oneSideSameLearningId,
      ],
      "Mutual matches appear first, then one-side matches, ordered deterministically by username",
    );

    // Limit after ranking
    const limit4Res = await getConnectionSuggestionsForUser(meId, { limit: 4 });
    assert.deepEqual(
      limit4Res.suggestions.map((s) => s.id),
      [mutualAId, mutualBId, oneSideNativeId, oneSideTeacherId],
      "limit=4 returns top 4 ranked matches",
    );

    // excludeUserId + limit=4
    const excludedRes = await getConnectionSuggestionsForUser(meId, {
      limit: 4,
      excludeUserId: mutualAId,
    });
    assert.deepEqual(
      excludedRes.suggestions.map((s) => s.id),
      [mutualBId, oneSideNativeId, oneSideTeacherId, oneSideLearnerId],
      "excludeUserId excludes target profile before limit slicing",
    );

    // HTTP checks
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;

    // Unauthenticated check
    const unauthRes = await fetch(`${baseUrl}/connections/suggestions`);
    assert.equal(unauthRes.status, 401, "Unauthenticated request returns 401");

    // Login as `me` to obtain auth cookies
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `verify_me_${runSuffix}@example.com`,
        password,
      }),
    });
    assert.equal(loginRes.status, 200, "Test user login should succeed");
    const rawCookies = loginRes.headers.getSetCookie();
    assert.ok(rawCookies.length > 0, "Login should set auth cookies");
    const cookieHeader = rawCookies
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

    // Authenticated without params
    const httpAll = await fetch(`${baseUrl}/connections/suggestions`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(httpAll.status, 200);
    const httpAllBody = (await httpAll.json()) as {
      suggestions: Array<{ id: string }>;
    };
    assert.deepEqual(
      httpAllBody.suggestions.map((s) => s.id),
      allIds,
    );

    // Authenticated with limit=4 & excludeUserId
    const httpLimited = await fetch(
      `${baseUrl}/connections/suggestions?limit=4&excludeUserId=${mutualAId}`,
      { headers: { Cookie: cookieHeader } },
    );
    assert.equal(httpLimited.status, 200);
    const httpLimitedBody = (await httpLimited.json()) as {
      suggestions: Array<{ id: string }>;
    };
    assert.deepEqual(
      httpLimitedBody.suggestions.map((s) => s.id),
      [mutualBId, oneSideNativeId, oneSideTeacherId, oneSideLearnerId],
    );

    // Invalid limit
    const httpBadLimit = await fetch(
      `${baseUrl}/connections/suggestions?limit=0`,
      { headers: { Cookie: cookieHeader } },
    );
    assert.equal(httpBadLimit.status, 400, "Invalid limit=0 returns 400");

    // Invalid excludeUserId
    const httpBadUuid = await fetch(
      `${baseUrl}/connections/suggestions?excludeUserId=not-a-uuid`,
      { headers: { Cookie: cookieHeader } },
    );
    assert.equal(httpBadUuid.status, 400, "Invalid UUID returns 400");

    console.log("✓ HTTP and database integration tests passed!");
  } finally {
    server.close();
    if (createdUserIds.length > 0) {
      await supabaseAdmin
        .from("friendships")
        .delete()
        .or(
          createdUserIds
            .map((id) => `user_one_id.eq.${id},user_two_id.eq.${id}`)
            .join(","),
        );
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
  console.log("\nALL CONNECTION SUGGESTIONS VERIFICATION TESTS PASSED!");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
