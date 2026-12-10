import "dotenv/config";
import app from "../src/app.js";
import http from "http";

async function test() {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://localhost:${address.port}`;

  try {
    // 1. Unauthenticated request to /api/v1/rooms/some-room-id/audio/token
    console.log("Testing unauthenticated POST /api/v1/rooms/test-room/audio/token...");
    const res = await fetch(`${baseUrl}/api/v1/rooms/test-room/audio/token`, {
      method: "POST",
    });

    console.log("Status:", res.status);
    const body = await res.json();
    console.log("Response body:", body);

    if (res.status !== 401) {
      throw new Error(`Expected status 401, received ${res.status}`);
    }

    console.log("Audio token route verification passed!");
  } finally {
    server.close();
  }
}

test().catch((err) => {
  console.error("Route test failed:", err);
  process.exit(1);
});
