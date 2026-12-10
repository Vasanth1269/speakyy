import { AccessToken } from "livekit-server-sdk";

export interface LiveKitConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
}

export function getLiveKitConfig(): LiveKitConfig {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();

  if (!url || !apiKey || !apiSecret) {
    throw new Error(
      "Missing required LiveKit environment variables (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)",
    );
  }

  return { url, apiKey, apiSecret };
}

export async function createLiveKitToken(
  roomId: string,
  userId: string,
  role: "owner" | "speaker" | "listener",
  userName?: string,
): Promise<{ token: string; url: string }> {
  const { url, apiKey, apiSecret } = getLiveKitConfig();

  const isPublisher = role === "owner" || role === "speaker";

  const at = new AccessToken(apiKey, apiSecret, {
    identity: userId,
    name: userName || userId,
    ttl: "6h",
  });

  at.addGrant({
    roomJoin: true,
    room: roomId,
    canSubscribe: true,
    canPublish: isPublisher,
    canPublishData: true,
  });

  const token = await at.toJwt();

  return {
    token,
    url,
  };
}
