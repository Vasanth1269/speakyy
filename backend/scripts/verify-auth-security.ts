import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import type { Session } from "@supabase/supabase-js";
import { clearAuthCookies, setAuthCookies } from "../src/lib/auth-cookies.js";
import { requireAllowedRequestOrigin } from "../src/middleware/csrf.middleware.js";

process.env.NODE_ENV = "production";
process.env.FRONTEND_URLS = "https://app.example";

const app = express();

app.use(requireAllowedRequestOrigin);
app.post("/set-cookies", (_request, response) => {
  setAuthCookies(response, {
    access_token: "access-token",
    refresh_token: "refresh-token",
  } as Pick<Session, "access_token" | "refresh_token">);
  response.status(204).send();
});
app.post("/clear-cookies", (_request, response) => {
  clearAuthCookies(response);
  response.status(204).send();
});
app.post("/protected-action", (_request, response) => {
  response.status(204).send();
});
app.get("/health", (_request, response) => {
  response.status(204).send();
});

const server = app.listen(0);
await new Promise<void>((resolve, reject) => {
  server.once("listening", resolve);
  server.once("error", reject);
});

const address = server.address() as AddressInfo;
const baseUrl = `http://127.0.0.1:${address.port}`;

function assertAuthCookieAttributes(setCookieHeaders: string[]): void {
  assert.equal(setCookieHeaders.length, 2);

  for (const header of setCookieHeaders) {
    assert.match(header, /; HttpOnly/);
    assert.match(header, /; Secure/);
    assert.match(header, /; SameSite=None/);
    assert.match(header, /; Path=\//);
  }
}

try {
  const setResponse = await fetch(`${baseUrl}/set-cookies`, {
    method: "POST",
    headers: { Origin: "https://app.example" },
  });
  assert.equal(setResponse.status, 204);
  assertAuthCookieAttributes(setResponse.headers.getSetCookie());

  const clearResponse = await fetch(`${baseUrl}/clear-cookies`, {
    method: "POST",
    headers: { Origin: "https://app.example" },
  });
  assert.equal(clearResponse.status, 204);
  assertAuthCookieAttributes(clearResponse.headers.getSetCookie());

  const allowedResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "POST",
    headers: { Origin: "https://app.example" },
  });
  assert.equal(allowedResponse.status, 204);

  const allowedRefererResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "POST",
    headers: { Referer: "https://app.example/dashboard" },
  });
  assert.equal(allowedRefererResponse.status, 204);

  const rejectedOriginResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "POST",
    headers: { Origin: "https://attacker.example" },
  });
  assert.equal(rejectedOriginResponse.status, 403);

  const rejectedRefererResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "POST",
    headers: { Referer: "https://attacker.example/dashboard" },
  });
  assert.equal(rejectedRefererResponse.status, 403);

  const noOriginResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "POST",
  });
  assert.equal(noOriginResponse.status, 403);

  const getResponse = await fetch(`${baseUrl}/health`);
  assert.equal(getResponse.status, 204);

  const optionsResponse = await fetch(`${baseUrl}/protected-action`, {
    method: "OPTIONS",
  });
  assert.equal(optionsResponse.status, 200);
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
}

console.log("Authentication cookie and CSRF verification passed.");
