import { supabaseAdmin } from "../lib/supabase.js";
import {
  createChatAttachmentUrl,
  deleteChatAttachment,
  uploadChatAttachment,
} from "../lib/storage.js";

export interface ParticipantProfile {
  id: string;
  username: string;
  profileImage: string | null;
  country: string | null;
  nativeLanguage: string | null;
  learningLanguage: string | null;
}

export interface ConversationLastMessage {
  id: string;
  senderId: string;
  content: string | null;
  createdAt: string;
  hasAttachment: boolean;
}

export interface ConversationSummary {
  id: string;
  otherParticipant: ParticipantProfile | null;
  lastMessage: ConversationLastMessage | null;
  updatedAt: string;
}

export interface MessageAttachment {
  id: string;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  url?: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderId: string;
  sender: {
    username: string;
    profileImage: string | null;
  };
  content: string | null;
  attachment: MessageAttachment | null;
  createdAt: string;
  isSeen: boolean;
}

export interface GetConversationMessagesResult {
  messages: ConversationMessage[];
  nextCursor: string | null;
  otherParticipantLastReadMessageId: string | null;
}

export interface MarkAsReadResult {
  conversationId: string;
  readerId: string;
  lastReadMessageId: string;
  originalSenderId: string;
}

export interface MessageCursor {
  createdAt: string;
  id: string;
}

export class ConversationNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "Conversation not found") {
    super(message);
    this.name = "ConversationNotFoundError";
  }
}

export class NotConversationParticipantError extends Error {
  public readonly statusCode = 403;

  constructor(message = "You are not authorized to view this conversation") {
    super(message);
    this.name = "NotConversationParticipantError";
  }
}

export class InvalidCursorError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Invalid pagination cursor") {
    super(message);
    this.name = "InvalidCursorError";
  }
}

export function encodeCursor(cursor: MessageCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodeCursor(cursorStr: string): MessageCursor | null {
  try {
    const raw = Buffer.from(cursorStr, "base64url").toString("utf8");
    const parsed = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.createdAt === "string" &&
      typeof parsed.id === "string"
    ) {
      return parsed as MessageCursor;
    }
    return null;
  } catch {
    return null;
  }
}

export async function listUserConversations(
  userId: string,
): Promise<{ conversations: ConversationSummary[] }> {
  const { data: convRows, error: convError } = await supabaseAdmin
    .from("conversations")
    .select("id, user_one_id, user_two_id, created_at, updated_at")
    .or(`user_one_id.eq.${userId},user_two_id.eq.${userId}`)
    .order("updated_at", { ascending: false });

  if (convError) {
    throw new Error(convError.message || "Failed to list conversations");
  }

  if (!convRows || convRows.length === 0) {
    return { conversations: [] };
  }

  const otherUserIds = Array.from(
    new Set(
      convRows.map((conv) =>
        conv.user_one_id === userId ? conv.user_two_id : conv.user_one_id,
      ),
    ),
  );

  const { data: profiles, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id, username, profile_image, country, native_language, learning_language")
    .in("id", otherUserIds);

  if (profileError) {
    throw new Error(profileError.message || "Failed to load participant profiles");
  }

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const lastMessages = await Promise.all(
    convRows.map(async (conv) => {
      const { data: msg, error: msgError } = await supabaseAdmin
        .from("private_messages")
        .select(`
          id,
          conversation_id,
          sender_id,
          content,
          created_at,
          private_message_attachments (
            id
          )
        `)
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (msgError) {
        throw new Error(msgError.message || "Failed to load latest message");
      }

      return { convId: conv.id, msg };
    }),
  );

  const lastMessageMap = new Map(lastMessages.map((item) => [item.convId, item.msg]));

  const conversations: ConversationSummary[] = convRows.map((conv) => {
    const otherUserId =
      conv.user_one_id === userId ? conv.user_two_id : conv.user_one_id;
    const profile = profileMap.get(otherUserId);
    const msg = lastMessageMap.get(conv.id);

    let hasAttachment = false;
    if (msg?.private_message_attachments) {
      hasAttachment = Array.isArray(msg.private_message_attachments)
        ? msg.private_message_attachments.length > 0
        : Boolean(msg.private_message_attachments);
    }

    return {
      id: conv.id,
      otherParticipant: profile
        ? {
            id: profile.id,
            username: profile.username,
            profileImage: profile.profile_image ?? null,
            country: profile.country ?? null,
            nativeLanguage: profile.native_language ?? null,
            learningLanguage: profile.learning_language ?? null,
          }
        : null,
      lastMessage: msg
        ? {
            id: msg.id,
            senderId: msg.sender_id,
            content: msg.content ?? null,
            createdAt: msg.created_at,
            hasAttachment,
          }
        : null,
      updatedAt: conv.updated_at,
    };
  });

  return { conversations };
}

export async function getConversationMessages(
  conversationId: string,
  userId: string,
  options: {
    cursor?: string;
    limit?: number;
  } = {},
): Promise<GetConversationMessagesResult> {
  const { data: conv, error: convError } = await supabaseAdmin
    .from("conversations")
    .select("id, user_one_id, user_two_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (convError) {
    throw new Error(convError.message || "Failed to load conversation");
  }

  if (!conv) {
    throw new ConversationNotFoundError();
  }

  if (conv.user_one_id !== userId && conv.user_two_id !== userId) {
    throw new NotConversationParticipantError();
  }

  const otherParticipantId =
    conv.user_one_id === userId ? conv.user_two_id : conv.user_one_id;

  // Retrieve the other participant's last read message cursor to determine seen state
  const { data: otherParticipantRow } = await supabaseAdmin
    .from("conversation_participants")
    .select("last_read_message_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", otherParticipantId)
    .maybeSingle();

  const otherLastReadId = otherParticipantRow?.last_read_message_id ?? null;

  let otherLastReadCreatedAt: string | null = null;
  if (otherLastReadId) {
    const { data: lastReadMsg } = await supabaseAdmin
      .from("private_messages")
      .select("created_at")
      .eq("id", otherLastReadId)
      .eq("conversation_id", conversationId)
      .maybeSingle();
    if (lastReadMsg) {
      otherLastReadCreatedAt = lastReadMsg.created_at;
    }
  }

  let decodedCursor: MessageCursor | null = null;
  if (options.cursor) {
    decodedCursor = decodeCursor(options.cursor);
    if (!decodedCursor) {
      throw new InvalidCursorError();
    }
  }

  const limit = options.limit ?? 50;

  let query = supabaseAdmin
    .from("private_messages")
    .select(`
      id,
      conversation_id,
      sender_id,
      content,
      created_at,
      profiles!private_messages_sender_id_fkey (
        username,
        profile_image
      ),
      private_message_attachments (
        id,
        storage_path,
        mime_type,
        file_size_bytes
      )
    `)
    .eq("conversation_id", conversationId);

  if (decodedCursor) {
    query = query.or(
      `created_at.lt.${decodedCursor.createdAt},and(created_at.eq.${decodedCursor.createdAt},id.lt.${decodedCursor.id})`,
    );
  }

  query = query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  const { data: rows, error: messagesError } = await query;

  if (messagesError) {
    throw new Error(messagesError.message || "Failed to fetch conversation messages");
  }

  const hasMore = (rows?.length ?? 0) > limit;
  const pageRows = (rows ?? []).slice(0, limit);

  let nextCursor: string | null = null;
  if (hasMore && pageRows.length > 0) {
    const oldestInPage = pageRows[pageRows.length - 1];
    nextCursor = encodeCursor({
      createdAt: oldestInPage.created_at,
      id: oldestInPage.id,
    });
  }

  const mappedMessages: ConversationMessage[] = await Promise.all(
    pageRows.map(async (row) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const attachment = Array.isArray(row.private_message_attachments)
        ? row.private_message_attachments[0]
        : row.private_message_attachments;

      const isSentByCurrentUser = row.sender_id === userId;
      let isSeen = false;
      if (isSentByCurrentUser && otherLastReadCreatedAt) {
        const rowTime = new Date(row.created_at).getTime();
        const readTime = new Date(otherLastReadCreatedAt).getTime();
        isSeen = rowTime < readTime || (rowTime === readTime && row.id <= otherLastReadId!);
      }

      const attachmentUrl = attachment
        ? await createChatAttachmentUrl(attachment.storage_path)
        : null;

      return {
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        sender: {
          username: profile?.username ?? "Unknown",
          profileImage: profile?.profile_image ?? null,
        },
        content: row.content ?? null,
        attachment: attachment
          ? {
              id: attachment.id,
              storagePath: attachment.storage_path,
              mimeType: attachment.mime_type,
              fileSizeBytes: attachment.file_size_bytes,
              url: attachmentUrl ?? undefined,
            }
          : null,
        createdAt: row.created_at,
        isSeen,
      };
    }),
  );

  // Reverse so displayed messages are in oldest -> newest chronological order
  mappedMessages.reverse();

  return {
    messages: mappedMessages,
    nextCursor,
    otherParticipantLastReadMessageId: otherLastReadId,
  };
}

export interface SentPrivateMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string | null;
  attachment: MessageAttachment | null;
  createdAt: string;
  otherParticipantId: string;
}

export async function sendPrivateMessage(
  conversationId: string,
  senderId: string,
  content: string | null,
  file?: Express.Multer.File,
): Promise<SentPrivateMessage> {
  // 1. Verify conversation exists
  const { data: conv, error: convError } = await supabaseAdmin
    .from("conversations")
    .select("id, user_one_id, user_two_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (convError) {
    throw new Error(convError.message || "Failed to load conversation");
  }

  if (!conv) {
    throw new ConversationNotFoundError();
  }

  // 2. Verify sender is a participant
  if (conv.user_one_id !== senderId && conv.user_two_id !== senderId) {
    throw new NotConversationParticipantError();
  }

  const otherParticipantId =
    conv.user_one_id === senderId ? conv.user_two_id : conv.user_one_id;

  const messageId = crypto.randomUUID();

  // If a file attachment is provided, upload to Supabase Storage first
  let uploadedAttachment: {
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
  } | null = null;

  if (file) {
    uploadedAttachment = await uploadChatAttachment(conversationId, messageId, file);
  }

  try {
    // 3. Insert message
    // Database trigger trg_update_conversation_timestamp atomically updates
    // conversations.updated_at = NEW.created_at in the exact same transaction.
    const { data: insertedMsg, error: insertMsgError } = await supabaseAdmin
      .from("private_messages")
      .insert({
        id: messageId,
        conversation_id: conversationId,
        sender_id: senderId,
        content: content ?? null,
      })
      .select("id, conversation_id, sender_id, content, created_at")
      .single();

    if (insertMsgError || !insertedMsg) {
      throw new Error(insertMsgError?.message || "Failed to insert private message");
    }

    let attachmentRecord: MessageAttachment | null = null;

    if (uploadedAttachment) {
      const { data: insertedAtt, error: insertAttError } = await supabaseAdmin
        .from("private_message_attachments")
        .insert({
          message_id: messageId,
          storage_path: uploadedAttachment.storagePath,
          mime_type: uploadedAttachment.mimeType,
          file_size_bytes: uploadedAttachment.fileSizeBytes,
        })
        .select("id, storage_path, mime_type, file_size_bytes")
        .single();

      if (insertAttError || !insertedAtt) {
        // Rollback inserted message row if attachment insert fails
        await supabaseAdmin.from("private_messages").delete().eq("id", messageId);
        throw new Error(insertAttError?.message || "Failed to insert attachment metadata");
      }

      const attachmentUrl = await createChatAttachmentUrl(insertedAtt.storage_path);
      attachmentRecord = {
        id: insertedAtt.id,
        storagePath: insertedAtt.storage_path,
        mimeType: insertedAtt.mime_type,
        fileSizeBytes: insertedAtt.file_size_bytes,
        url: attachmentUrl ?? undefined,
      };
    }

    return {
      id: insertedMsg.id,
      conversationId: insertedMsg.conversation_id,
      senderId: insertedMsg.sender_id,
      content: insertedMsg.content,
      attachment: attachmentRecord,
      createdAt: insertedMsg.created_at,
      otherParticipantId,
    };
  } catch (err) {
    // If Storage upload succeeded but database operations failed, attempt to delete the uploaded object
    if (uploadedAttachment) {
      await deleteChatAttachment(uploadedAttachment.storagePath);
    }
    throw err;
  }
}

export async function markConversationAsRead(
  conversationId: string,
  userId: string,
  messageId?: string,
): Promise<MarkAsReadResult | null> {
  // 1. Verify conversation exists and user is participant
  const { data: conv, error: convError } = await supabaseAdmin
    .from("conversations")
    .select("id, user_one_id, user_two_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (convError) {
    throw new Error(convError.message || "Failed to load conversation");
  }

  if (!conv) {
    throw new ConversationNotFoundError();
  }

  if (conv.user_one_id !== userId && conv.user_two_id !== userId) {
    throw new NotConversationParticipantError();
  }

  // 2. Identify the target message
  let targetMsg: {
    id: string;
    conversation_id: string;
    sender_id: string;
    created_at: string;
  } | null = null;

  if (messageId) {
    const { data: msg, error: msgError } = await supabaseAdmin
      .from("private_messages")
      .select("id, conversation_id, sender_id, created_at")
      .eq("id", messageId)
      .eq("conversation_id", conversationId)
      .maybeSingle();

    if (msgError) {
      throw new Error(msgError.message || "Failed to query target message");
    }
    if (!msg) {
      return null;
    }
    targetMsg = msg;
  } else {
    // Latest message in conversation sent by the other participant
    const { data: latestMsg, error: latestMsgError } = await supabaseAdmin
      .from("private_messages")
      .select("id, conversation_id, sender_id, created_at")
      .eq("conversation_id", conversationId)
      .neq("sender_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestMsgError) {
      throw new Error(latestMsgError.message || "Failed to query latest message");
    }
    targetMsg = latestMsg;
  }

  if (!targetMsg) {
    return null;
  }

  // Target message MUST NOT be sent by the reader (only received messages can be marked as read)
  if (targetMsg.sender_id === userId) {
    return null;
  }

  // 3. Check current last_read_message_id of this participant
  const { data: participantRow, error: participantError } = await supabaseAdmin
    .from("conversation_participants")
    .select("conversation_id, user_id, last_read_message_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (participantError) {
    throw new Error(participantError.message || "Failed to query participant read state");
  }

  const currentLastReadId = participantRow?.last_read_message_id;

  if (currentLastReadId === targetMsg.id) {
    // Unchanged read state -> avoid duplicate writes and duplicate notifications
    return null;
  }

  if (currentLastReadId) {
    // Compare created_at and id to ensure cursor advances strictly forward
    const { data: currMsg, error: currMsgError } = await supabaseAdmin
      .from("private_messages")
      .select("id, created_at")
      .eq("id", currentLastReadId)
      .eq("conversation_id", conversationId)
      .maybeSingle();

    if (currMsgError) {
      throw new Error(currMsgError.message || "Failed to check current read message cursor");
    }

    if (currMsg) {
      const targetTime = new Date(targetMsg.created_at).getTime();
      const currTime = new Date(currMsg.created_at).getTime();
      const isTargetNewer =
        targetTime > currTime || (targetTime === currTime && targetMsg.id > currMsg.id);

      if (!isTargetNewer) {
        // Read cursor cannot move backwards or across conversations
        return null;
      }
    }
  }

  // 4. Persist update in PostgreSQL
  if (participantRow) {
    const { error: updateError } = await supabaseAdmin
      .from("conversation_participants")
      .update({ last_read_message_id: targetMsg.id })
      .eq("conversation_id", conversationId)
      .eq("user_id", userId);

    if (updateError) {
      throw new Error(updateError.message || "Failed to update last_read_message_id");
    }
  } else {
    const { error: insertError } = await supabaseAdmin
      .from("conversation_participants")
      .insert({
        conversation_id: conversationId,
        user_id: userId,
        last_read_message_id: targetMsg.id,
      });

    if (insertError) {
      throw new Error(insertError.message || "Failed to insert participant read cursor");
    }
  }

  return {
    conversationId,
    readerId: userId,
    lastReadMessageId: targetMsg.id,
    originalSenderId: targetMsg.sender_id,
  };
}

// ---------------------------------------------------------------------------
// Say Hi — conversation initiation
// ---------------------------------------------------------------------------

export interface SayHiResult {
  conversationId: string;
  alreadySent: boolean;
  message: {
    id: string;
    conversationId: string;
    senderId: string;
    content: string;
    createdAt: string;
  } | null;
  otherParticipantId: string;
}

export class RecipientNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "Recipient not found") {
    super(message);
    this.name = "RecipientNotFoundError";
  }
}

export class SelfGreetingError extends Error {
  public readonly statusCode = 400;

  constructor(message = "You cannot send a greeting to yourself") {
    super(message);
    this.name = "SelfGreetingError";
  }
}

/**
 * Creates or reuses a private conversation and sends a personalized greeting
 * as the first message. Safe against concurrent duplicate requests due to
 * the unique user-pair constraint on conversations and the unique partial
 * index on is_say_hi=true messages.
 */
export async function sayHi(
  senderId: string,
  recipientId: string,
): Promise<SayHiResult> {
  // 1. Self-greeting guard
  if (senderId === recipientId) {
    throw new SelfGreetingError();
  }

  // 2. Confirm recipient exists and fetch their display name
  const { data: recipientProfile, error: recipientError } = await supabaseAdmin
    .from("profiles")
    .select("id, username")
    .eq("id", recipientId)
    .maybeSingle();

  if (recipientError) {
    throw new Error(recipientError.message || "Failed to look up recipient");
  }

  if (!recipientProfile) {
    throw new RecipientNotFoundError();
  }

  const greetingText = `Hello ${recipientProfile.username}!`;

  // 3. Canonical ordering required by the check constraint
  const userOneId = senderId < recipientId ? senderId : recipientId;
  const userTwoId = senderId < recipientId ? recipientId : senderId;

  // 4. Check whether a conversation already exists for this pair
  const { data: existingConv, error: convLookupError } = await supabaseAdmin
    .from("conversations")
    .select("id, initiated_by")
    .eq("user_one_id", userOneId)
    .eq("user_two_id", userTwoId)
    .maybeSingle();

  if (convLookupError) {
    throw new Error(convLookupError.message || "Failed to look up conversation");
  }

  // 5a. Conversation already exists — check if a say-hi message is already present
  if (existingConv) {
    const { data: existingGreeting, error: greetingLookupError } = await supabaseAdmin
      .from("private_messages")
      .select("id, conversation_id, sender_id, content, created_at")
      .eq("conversation_id", existingConv.id)
      .eq("sender_id", senderId)
      .eq("is_say_hi", true)
      .maybeSingle();

    if (greetingLookupError) {
      throw new Error(greetingLookupError.message || "Failed to check existing greeting");
    }

    if (existingGreeting) {
      // Already sent — return without inserting a duplicate
      return {
        conversationId: existingConv.id,
        alreadySent: true,
        message: null,
        otherParticipantId: recipientId,
      };
    }

    // Conversation exists but this sender has not sent say-hi yet.
    // (E.g. the other user initiated first, and now this user clicks Say Hi.)
    // Fall through to insert the greeting into the existing conversation.
    const messageId = crypto.randomUUID();
    const { data: insertedMsg, error: insertMsgError } = await supabaseAdmin
      .from("private_messages")
      .insert({
        id: messageId,
        conversation_id: existingConv.id,
        sender_id: senderId,
        content: greetingText,
        is_say_hi: true,
      })
      .select("id, conversation_id, sender_id, content, created_at")
      .single();

    if (insertMsgError || !insertedMsg) {
      // Unique partial index violation = concurrent duplicate — treat as already sent
      if (insertMsgError?.code === "23505") {
        return {
          conversationId: existingConv.id,
          alreadySent: true,
          message: null,
          otherParticipantId: recipientId,
        };
      }
      throw new Error(insertMsgError?.message || "Failed to insert greeting");
    }

    return {
      conversationId: existingConv.id,
      alreadySent: false,
      message: {
        id: insertedMsg.id,
        conversationId: insertedMsg.conversation_id,
        senderId: insertedMsg.sender_id,
        content: insertedMsg.content ?? greetingText,
        createdAt: insertedMsg.created_at,
      },
      otherParticipantId: recipientId,
    };
  }

  // 5b. No conversation yet — create it
  const { data: newConv, error: createConvError } = await supabaseAdmin
    .from("conversations")
    .insert({
      user_one_id: userOneId,
      user_two_id: userTwoId,
      initiated_by: senderId,
    })
    .select("id")
    .single();

  if (createConvError || !newConv) {
    // Unique pair constraint violation = concurrent creation — retry lookup
    if (createConvError?.code === "23505") {
      const { data: racedConv, error: racedError } = await supabaseAdmin
        .from("conversations")
        .select("id")
        .eq("user_one_id", userOneId)
        .eq("user_two_id", userTwoId)
        .single();

      if (racedError || !racedConv) {
        throw new Error("Failed to resolve concurrent conversation creation");
      }

      // Return as-is: the winner of the race will insert the greeting
      return {
        conversationId: racedConv.id,
        alreadySent: false,
        message: null,
        otherParticipantId: recipientId,
      };
    }
    throw new Error(createConvError?.message || "Failed to create conversation");
  }

  const conversationId = newConv.id;

  // 6. Insert both participant records (required by the schema trigger)
  const { error: participantsError } = await supabaseAdmin
    .from("conversation_participants")
    .insert([
      { conversation_id: conversationId, user_id: senderId },
      { conversation_id: conversationId, user_id: recipientId },
    ]);

  if (participantsError) {
    // Rollback: remove the conversation row so the state remains consistent
    await supabaseAdmin.from("conversations").delete().eq("id", conversationId);
    throw new Error(participantsError.message || "Failed to create conversation participants");
  }

  // 7. Insert the personalized greeting with is_say_hi=true
  const messageId = crypto.randomUUID();
  const { data: insertedMsg, error: insertMsgError } = await supabaseAdmin
    .from("private_messages")
    .insert({
      id: messageId,
      conversation_id: conversationId,
      sender_id: senderId,
      content: greetingText,
      is_say_hi: true,
    })
    .select("id, conversation_id, sender_id, content, created_at")
    .single();

  if (insertMsgError || !insertedMsg) {
    // Cleanup conversation + participants on message failure
    await supabaseAdmin
      .from("conversation_participants")
      .delete()
      .eq("conversation_id", conversationId);
    await supabaseAdmin.from("conversations").delete().eq("id", conversationId);
    throw new Error(insertMsgError?.message || "Failed to insert greeting message");
  }

  return {
    conversationId,
    alreadySent: false,
    message: {
      id: insertedMsg.id,
      conversationId: insertedMsg.conversation_id,
      senderId: insertedMsg.sender_id,
      content: insertedMsg.content ?? greetingText,
      createdAt: insertedMsg.created_at,
    },
    otherParticipantId: recipientId,
  };
}
