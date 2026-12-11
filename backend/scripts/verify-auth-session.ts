import "dotenv/config";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../src/lib/supabase.js";

process.env.NODE_ENV = "production";

const { default: app } = await import("../src/app.js");

const email = `auth-security-${randomUUID()}@example.com`;
const password = `Temp-${randomUUID()}!`;
let userId: string | undefined;

const server = app.listen(0);
await new Promise<void>((resolve, reject) => {
  server.once("listening", resolve);
  server.once("error", reject);
});

const address = server.address() as AddressInfo;
const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
const origin = "http://localhost:5173";

async function deleteTemporaryUser(id: string): Promise<void> {
  const profileDeletion = await supabaseAdmin
    .from("profiles")
    .delete()
    .eq("id", id);
  assert.ok(!profileDeletion.error, profileDeletion.error?.message);

  const userDeletion = await supabaseAdmin.auth.admin.deleteUser(id);
  assert.ok(!userDeletion.error, userDeletion.error?.message);
}

function getCookieValue(headers: Headers, name: string): string {
  const cookieHeader = headers
    .getSetCookie()
    .find((header) => header.startsWith(`${name}=`));

  assert.ok(cookieHeader, `Missing ${name} cookie`);
  return cookieHeader.split(";", 1)[0];
}

function assertAuthCookieAttributes(headers: Headers): void {
  const cookies = headers.getSetCookie();
  assert.equal(cookies.length, 2);

  for (const cookie of cookies) {
    assert.match(cookie, /; HttpOnly/);
    assert.match(cookie, /; Secure/);
    assert.match(cookie, /; SameSite=None/);
    assert.match(cookie, /; Path=\//);
  }
}

try {
  const existingUsers = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });
  assert.ok(!existingUsers.error, existingUsers.error?.message);

  for (const existingUser of existingUsers.data.users) {
    if (existingUser.email?.startsWith("auth-security-")) {
      await deleteTemporaryUser(existingUser.id);
    }
  }

  const created = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      username: `auth_${randomUUID().replaceAll("-", "").slice(0, 12)}`,
    },
  });

  assert.ok(!created.error, created.error?.message);
  assert.ok(created.data.user, "Temporary Auth user was not created");
  userId = created.data.user.id;

  const loginResponse = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginResponse.status, 200);
  assertAuthCookieAttributes(loginResponse.headers);

  const accessCookie = getCookieValue(loginResponse.headers, "speake_access_token");
  const refreshCookie = getCookieValue(loginResponse.headers, "speake_refresh_token");

  const profileResponse = await fetch(`${baseUrl}/profile/me`, {
    headers: {
      Cookie: `${accessCookie}; ${refreshCookie}`,
      Origin: origin,
    },
  });
  assert.equal(profileResponse.status, 200);

  const refreshResponse = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      Cookie: refreshCookie,
      Origin: origin,
    },
  });
  assert.equal(refreshResponse.status, 200);
  assertAuthCookieAttributes(refreshResponse.headers);

  const refreshedAccessCookie = getCookieValue(
    refreshResponse.headers,
    "speake_access_token",
  );
  const refreshedProfileResponse = await fetch(`${baseUrl}/profile/me`, {
    headers: {
      Cookie: refreshedAccessCookie,
      Origin: origin,
    },
  });
  assert.equal(refreshedProfileResponse.status, 200);

  const invalidRefreshResponse = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      Cookie: "speake_refresh_token=invalid-token",
      Origin: origin,
    },
  });
  assert.equal(invalidRefreshResponse.status, 401);
  assertAuthCookieAttributes(invalidRefreshResponse.headers);

  const logoutResponse = await fetch(`${baseUrl}/auth/logout`, {
    method: "POST",
    headers: {
      Cookie: `${refreshedAccessCookie}; ${getCookieValue(refreshResponse.headers, "speake_refresh_token")}`,
      Origin: origin,
    },
  });
  assert.equal(logoutResponse.status, 204);
  assertAuthCookieAttributes(logoutResponse.headers);
} finally {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

  if (userId) {
    await deleteTemporaryUser(userId);
  }
}

console.log("Live authentication session verification passed.");
