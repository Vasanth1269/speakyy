import { TokenVerifier } from "livekit-server-sdk";
import { createLiveKitToken } from "../src/lib/livekit.js";

async function test() {
  process.env.LIVEKIT_URL = "wss://test.livekit.cloud";
  process.env.LIVEKIT_API_KEY = "API_KEY_TEST_123";
  process.env.LIVEKIT_API_SECRET = "12345678901234567890123456789012";

  console.log("Testing token generation for listener...");
  const listenerToken = await createLiveKitToken("room-123", "user-listener", "listener", "Alice");
  console.log("Listener token generated:", !!listenerToken.token, "URL:", listenerToken.url);

  console.log("Testing token generation for speaker...");
  const speakerToken = await createLiveKitToken("room-123", "user-speaker", "speaker", "Bob");
  console.log("Speaker token generated:", !!speakerToken.token);

  console.log("Testing token generation for owner...");
  const ownerToken = await createLiveKitToken("room-123", "user-owner", "owner", "Charlie");
  console.log("Owner token generated:", !!ownerToken.token);

  const verifier = new TokenVerifier(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);

  const listenerClaims = await verifier.verify(listenerToken.token);
  console.log("Listener claims:", {
    sub: listenerClaims.sub,
    name: listenerClaims.name,
    video: listenerClaims.video,
  });

  if (
    listenerClaims.video?.room !== "room-123" ||
    listenerClaims.video?.canPublish !== false ||
    listenerClaims.video?.canSubscribe !== true ||
    listenerClaims.video?.roomJoin !== true
  ) {
    throw new Error("Listener claims mismatch");
  }

  const speakerClaims = await verifier.verify(speakerToken.token);
  console.log("Speaker claims:", {
    sub: speakerClaims.sub,
    name: speakerClaims.name,
    video: speakerClaims.video,
  });

  if (
    speakerClaims.video?.room !== "room-123" ||
    speakerClaims.video?.canPublish !== true ||
    speakerClaims.video?.canSubscribe !== true ||
    speakerClaims.video?.roomJoin !== true
  ) {
    throw new Error("Speaker claims mismatch");
  }

  const ownerClaims = await verifier.verify(ownerToken.token);
  console.log("Owner claims:", {
    sub: ownerClaims.sub,
    name: ownerClaims.name,
    video: ownerClaims.video,
  });

  if (
    ownerClaims.video?.room !== "room-123" ||
    ownerClaims.video?.canPublish !== true ||
    ownerClaims.video?.canSubscribe !== true ||
    ownerClaims.video?.roomJoin !== true
  ) {
    throw new Error("Owner claims mismatch");
  }

  console.log("All LiveKit token grant assertions passed successfully!");
}

test().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
