import {
  Room,
  RoomEvent,
  RemoteTrack,
  Track,
} from "livekit-client";
import { apiRequest } from "./api";

export interface AudioTokenResponse {
  token: string;
  url: string;
}

class LiveKitService {
  private currentRoom: Room | null = null;
  private currentRoomId: string | null = null;
  private attachedElements: HTMLMediaElement[] = [];

  /**
   * Request audio token from backend
   */
  public async fetchAudioToken(roomId: string): Promise<AudioTokenResponse> {
    return apiRequest<AudioTokenResponse>(`/rooms/${roomId}/audio/token`, {
      method: "POST",
    });
  }

  /**
   * Connect to LiveKit for the current room
   */
  public async connectLiveKit(
    roomId: string,
    role: "owner" | "speaker" | "listener",
  ): Promise<Room> {
    // If already connected to this room, avoid duplicate connection
    if (
      this.currentRoom &&
      this.currentRoom.state === "connected" &&
      this.currentRoomId === roomId
    ) {
      return this.currentRoom;
    }

    // Clean up any previous connection
    this.disconnectLiveKit();

    const { token, url } = await this.fetchAudioToken(roomId);

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: {
        autoGainControl: true,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    // Handle remote speaker audio tracks
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) {
        const audioElement = track.attach();
        this.attachedElements.push(audioElement);
      }
    });

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) {
        const detached = track.detach();
        detached.forEach((el) => {
          el.remove();
          this.attachedElements = this.attachedElements.filter((item) => item !== el);
        });
      }
    });

    room.on(RoomEvent.Disconnected, () => {
      this.cleanupAttachedElements();
    });

    await room.connect(url, token, {
      autoSubscribe: true,
    });

    this.currentRoom = room;
    this.currentRoomId = roomId;

    // Publish mic only if user is owner or speaker
    if (role === "owner" || role === "speaker") {
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
      } catch (err) {
        console.warn("[LiveKit] Failed to enable microphone on initial connect:", err);
      }
    } else {
      try {
        await room.localParticipant.setMicrophoneEnabled(false);
      } catch {
        // Expected for listener
      }
    }

    return room;
  }

  /**
   * Called when current user is promoted to speaker (stage:accepted)
   * Fetches updated token with publish permissions and enables mic
   */
  public async promoteToSpeaker(roomId: string): Promise<void> {
    this.disconnectLiveKit();
    await this.connectLiveKit(roomId, "speaker");
  }

  /**
   * Toggle or set microphone enabled state
   */
  public async setMicrophoneEnabled(enabled: boolean): Promise<boolean> {
    if (!this.currentRoom || this.currentRoom.state !== "connected") {
      return false;
    }
    try {
      await this.currentRoom.localParticipant.setMicrophoneEnabled(enabled);
      return this.currentRoom.localParticipant.isMicrophoneEnabled;
    } catch (err) {
      console.error("[LiveKit] Failed to set microphone state:", err);
      return false;
    }
  }

  /**
   * Get current microphone state
   */
  public isMicrophoneEnabled(): boolean {
    return this.currentRoom?.localParticipant?.isMicrophoneEnabled ?? false;
  }

  /**
   * Expose the current LiveKit Room instance so callers can subscribe
   * to room-level events (e.g. RoomEvent.ActiveSpeakersChanged) without
   * creating a duplicate connection.
   */
  public getRoom(): Room | null {
    return this.currentRoom;
  }

  /**
   * Clean up attached audio DOM elements
   */
  private cleanupAttachedElements(): void {
    this.attachedElements.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {
        // Ignore
      }
    });
    this.attachedElements = [];
  }

  /**
   * Disconnect from LiveKit and clean up resources
   */
  public disconnectLiveKit(): void {
    if (this.currentRoom) {
      try {
        this.currentRoom.disconnect();
      } catch (err) {
        console.warn("[LiveKit] Disconnect error:", err);
      }
      this.currentRoom = null;
    }
    this.currentRoomId = null;
    this.cleanupAttachedElements();
  }
}

export const liveKitService = new LiveKitService();
