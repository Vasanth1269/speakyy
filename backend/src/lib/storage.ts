import crypto from "node:crypto";
import path from "node:path";
import { supabaseAdmin } from "./supabase.js";

export const CHAT_ATTACHMENTS_BUCKET = "chat-attachments";
export const AVATARS_BUCKET = "avatars";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedAvatarMimeType = (typeof ALLOWED_AVATAR_MIME_TYPES)[number];

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

let bucketChecked = false;
let avatarsBucketChecked = false;

export async function ensureChatAttachmentsBucket(): Promise<void> {
  if (bucketChecked) return;

  try {
    const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
    if (listError) {
      console.error("[Storage] Failed to list storage buckets:", listError);
      return;
    }

    const exists = (buckets ?? []).some((b) => b.name === CHAT_ATTACHMENTS_BUCKET);
    if (!exists) {
      const { error: createError } = await supabaseAdmin.storage.createBucket(
        CHAT_ATTACHMENTS_BUCKET,
        {
          public: false,
          fileSizeLimit: MAX_ATTACHMENT_SIZE_BYTES,
          allowedMimeTypes: [...ALLOWED_IMAGE_MIME_TYPES],
        },
      );
      if (createError) {
        console.error("[Storage] Failed to create chat-attachments bucket:", createError);
      } else {
        console.log(`[Storage] Created private bucket: ${CHAT_ATTACHMENTS_BUCKET}`);
      }
    }
    bucketChecked = true;
  } catch (err) {
    console.error("[Storage] Error verifying chat-attachments bucket:", err);
  }
}

export async function ensureAvatarsBucket(): Promise<void> {
  if (avatarsBucketChecked) return;

  try {
    const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
    if (listError) {
      console.error("[Storage] Failed to list storage buckets for avatars:", listError);
      return;
    }

    const exists = (buckets ?? []).some((b) => b.name === AVATARS_BUCKET);
    if (!exists) {
      const { error: createError } = await supabaseAdmin.storage.createBucket(
        AVATARS_BUCKET,
        {
          public: true,
          fileSizeLimit: MAX_AVATAR_SIZE_BYTES,
          allowedMimeTypes: [...ALLOWED_AVATAR_MIME_TYPES],
        },
      );
      if (createError) {
        console.error("[Storage] Failed to create avatars bucket:", createError);
      } else {
        console.log(`[Storage] Created public bucket: ${AVATARS_BUCKET}`);
      }
    }
    avatarsBucketChecked = true;
  } catch (err) {
    console.error("[Storage] Error verifying avatars bucket:", err);
  }
}

export function getExtensionForMimeType(mimeType: string, filename?: string): string {
  if (MIME_EXTENSION_MAP[mimeType]) {
    return MIME_EXTENSION_MAP[mimeType];
  }
  if (filename) {
    const ext = path.extname(filename).replace(".", "").toLowerCase();
    if (ext) return ext;
  }
  return "bin";
}

export async function uploadChatAttachment(
  conversationId: string,
  messageId: string,
  file: Express.Multer.File,
): Promise<{ storagePath: string; mimeType: string; fileSizeBytes: number }> {
  await ensureChatAttachmentsBucket();

  const extension = getExtensionForMimeType(file.mimetype, file.originalname);
  const storagePath = `conversations/${conversationId}/${messageId}.${extension}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from(CHAT_ATTACHMENTS_BUCKET)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload attachment: ${uploadError.message}`);
  }

  return {
    storagePath,
    mimeType: file.mimetype,
    fileSizeBytes: file.size,
  };
}

export async function createChatAttachmentUrl(
  storagePath: string,
  expiresInSeconds = 60 * 60 * 24,
): Promise<string | null> {
  if (!storagePath) {
    return null;
  }

  try {
    const { data, error } = await supabaseAdmin.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      console.error(
        `[Storage] Failed to create signed attachment URL for ${storagePath}:`,
        error,
      );
      return null;
    }

    return data.signedUrl;
  } catch (error) {
    console.error(
      `[Storage] Error creating signed attachment URL for ${storagePath}:`,
      error,
    );
    return null;
  }
}

export async function deleteChatAttachment(storagePath: string): Promise<boolean> {
  try {
    const { error } = await supabaseAdmin.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .remove([storagePath]);

    if (error) {
      recordDurableCleanupFailure(storagePath, error);
      return false;
    }
    return true;
  } catch (err) {
    recordDurableCleanupFailure(storagePath, err);
    return false;
  }
}

export function recordDurableCleanupFailure(storagePath: string, error: unknown): void {
  const errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
  console.error(
    `[DURABLE_STORAGE_CLEANUP_FAILURE] timestamp=${new Date().toISOString()} bucket=${CHAT_ATTACHMENTS_BUCKET} path=${storagePath} error=${errorMessage}`,
  );
}

export function validateAvatarContent(file: Express.Multer.File): void {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.mimetype as AllowedAvatarMimeType)) {
    throw new Error("Invalid file format. Allowed formats: JPEG, PNG, WebP");
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    throw new Error(`File exceeds maximum size of ${MAX_AVATAR_SIZE_BYTES / (1024 * 1024)}MB`);
  }

  const buffer = file.buffer;
  if (!buffer || buffer.length < 12) {
    throw new Error("Invalid or empty image file content");
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (!isJpeg && !isPng && !isWebp) {
    throw new Error("File content does not match allowed image formats (JPEG, PNG, WebP)");
  }
}

export async function uploadAvatarFile(
  userId: string,
  file: Express.Multer.File,
): Promise<{ publicUrl: string; storagePath: string }> {
  await ensureAvatarsBucket();

  validateAvatarContent(file);

  const extension = getExtensionForMimeType(file.mimetype, file.originalname);
  const filename = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const storagePath = `${userId}/${filename}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from(AVATARS_BUCKET)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload avatar to storage: ${uploadError.message}`);
  }

  const { data } = supabaseAdmin.storage
    .from(AVATARS_BUCKET)
    .getPublicUrl(storagePath);

  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function deleteAvatarFile(userId: string, storagePath: string): Promise<boolean> {
  const normalized = storagePath.replace(/^\/+/, "");
  if (!normalized.startsWith(`${userId}/`)) {
    console.warn(`[Storage] Refusing to delete avatar not owned by user: ${storagePath} for user ${userId}`);
    return false;
  }

  try {
    const { error } = await supabaseAdmin.storage
      .from(AVATARS_BUCKET)
      .remove([normalized]);

    if (error) {
      recordDurableAvatarCleanupFailure(normalized, error);
      return false;
    }
    return true;
  } catch (err) {
    recordDurableAvatarCleanupFailure(normalized, err);
    return false;
  }
}

export function recordDurableAvatarCleanupFailure(storagePath: string, error: unknown): void {
  const errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
  console.error(
    `[DURABLE_STORAGE_CLEANUP_FAILURE] timestamp=${new Date().toISOString()} bucket=${AVATARS_BUCKET} path=${storagePath} error=${errorMessage}`,
  );
}

export function extractAvatarStoragePath(imageUrl: string | null | undefined, userId: string): string | null {
  if (!imageUrl) return null;
  const marker = `/${AVATARS_BUCKET}/`;
  const markerIndex = imageUrl.indexOf(marker);
  if (markerIndex !== -1) {
    const pathPart = imageUrl.substring(markerIndex + marker.length);
    if (pathPart.startsWith(`${userId}/`)) {
      return pathPart;
    }
  }
  if (imageUrl.startsWith(`${userId}/`)) {
    return imageUrl;
  }
  return null;
}
