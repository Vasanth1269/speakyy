import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import { getSocket } from "./socket";

export type PresenceStatus = "online" | "offline";

type PresenceListener = (userId: string, status: PresenceStatus) => void;

const presenceState: Record<string, PresenceStatus> = {};
const listeners = new Set<PresenceListener>();
const trackedUserIds = new Set<string>();
let attachedSocket: Socket | null = null;

function handlePresenceOnline({ userId }: { userId?: string }): void {
  if (typeof userId === "string" && userId.trim()) {
    updatePresenceState(userId.trim(), "online");
  }
}

function handlePresenceOffline({ userId }: { userId?: string }): void {
  if (typeof userId === "string" && userId.trim()) {
    updatePresenceState(userId.trim(), "offline");
  }
}

function handlePresenceConnect(): void {
  const userIds = Array.from(trackedUserIds);
  if (userIds.length > 0) {
    requestPresenceStatus(userIds);
  }
}

function notifyListeners(userId: string, status: PresenceStatus): void {
  listeners.forEach((listener) => listener(userId, status));
}

function updatePresenceState(userId: string, status: PresenceStatus): void {
  const currentStatus = presenceState[userId];
  if (currentStatus === status) {
    return;
  }

  presenceState[userId] = status;
  notifyListeners(userId, status);
}

function requestPresenceStatus(userIds: string[]): void {
  const uniqueUserIds = [...new Set(userIds.filter((id) => Boolean(id && id.trim())))];
  if (uniqueUserIds.length === 0) {
    return;
  }

  const socket = getSocket();
  if (!socket.connected) {
    uniqueUserIds.forEach((userId) => updatePresenceState(userId, "offline"));
    return;
  }

  socket.emit(
    "presence:get-status",
    { userIds: uniqueUserIds },
    (response?: { users?: Array<{ userId: string; status?: string }> }) => {
      const statuses = response?.users ?? [];

      for (const userId of uniqueUserIds) {
        const matchedUser = statuses.find((entry) => entry.userId === userId);
        const nextStatus: PresenceStatus =
          matchedUser?.status === "online" ? "online" : "offline";
        updatePresenceState(userId, nextStatus);
      }
    },
  );
}

function attachPresenceSocketListeners(): void {
  const socket = getSocket();
  if (attachedSocket === socket) {
    if (socket.connected) {
      requestPresenceStatus(Array.from(trackedUserIds));
    }
    return;
  }

  if (attachedSocket) {
    attachedSocket.off("presence:online", handlePresenceOnline);
    attachedSocket.off("presence:offline", handlePresenceOffline);
    attachedSocket.off("connect", handlePresenceConnect);
  }

  socket.on("presence:online", handlePresenceOnline);
  socket.on("presence:offline", handlePresenceOffline);
  socket.on("connect", handlePresenceConnect);
  attachedSocket = socket;
}

export function getPresenceStatus(userId: string): PresenceStatus {
  return presenceState[userId] ?? "offline";
}

export function clearPresenceState(): void {
  for (const userId of Object.keys(presenceState)) {
    delete presenceState[userId];
  }
  trackedUserIds.clear();
}

export function trackPresenceUsers(userIds: string[]): void {
  const uniqueUserIds = [...new Set(userIds.filter((id) => Boolean(id && id.trim())))];
  if (uniqueUserIds.length === 0) {
    return;
  }

  uniqueUserIds.forEach((userId) => trackedUserIds.add(userId));
  attachPresenceSocketListeners();
  requestPresenceStatus(uniqueUserIds);
}

export function subscribePresence(listener: PresenceListener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function usePresenceStatusMap(userIds: string[]): Record<string, PresenceStatus> {
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceStatus>>({});

  useEffect(() => {
    const uniqueUserIds = [...new Set(userIds.filter((id) => Boolean(id && id.trim())))];

    if (uniqueUserIds.length === 0) {
      setPresenceMap({});
      return;
    }

    trackPresenceUsers(uniqueUserIds);

    const unsubscribe = subscribePresence((userId, status) => {
      if (!uniqueUserIds.includes(userId)) {
        return;
      }

      setPresenceMap((prev) => {
        const currentStatus = prev[userId];
        if (currentStatus === status) {
          return prev;
        }

        return {
          ...prev,
          [userId]: status,
        };
      });
    });

    setPresenceMap((prev) => {
      const next = { ...prev };
      for (const userId of uniqueUserIds) {
        next[userId] = getPresenceStatus(userId);
      }
      return next;
    });

    return unsubscribe;
  }, [userIds.join(",")]);

  return presenceMap;
}
