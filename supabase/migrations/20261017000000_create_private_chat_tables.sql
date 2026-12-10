CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_one_id UUID NOT NULL REFERENCES public.profiles(id),
  user_two_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT check_conversation_canonical_order CHECK (user_one_id < user_two_id),
  CONSTRAINT uq_conversations_user_pair UNIQUE (user_one_id, user_two_id)
);

CREATE TABLE IF NOT EXISTS public.conversation_participants (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_read_message_id UUID,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.private_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id),
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_private_messages_conversation_id UNIQUE (conversation_id, id),
  CONSTRAINT fk_private_messages_sender_participant FOREIGN KEY (conversation_id, sender_id)
    REFERENCES public.conversation_participants(conversation_id, user_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_conversation_participants_last_read'
  ) THEN
    ALTER TABLE public.conversation_participants
      ADD CONSTRAINT fk_conversation_participants_last_read
      FOREIGN KEY (conversation_id, last_read_message_id)
      REFERENCES public.private_messages(conversation_id, id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.private_message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL UNIQUE REFERENCES public.private_messages(id),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.check_conversation_participant()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = NEW.conversation_id
      AND (user_one_id = NEW.user_id OR user_two_id = NEW.user_id)
  ) THEN
    RAISE EXCEPTION 'User % is not a participant (user_one or user_two) in conversation %', NEW.user_id, NEW.conversation_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_conversation_participant ON public.conversation_participants;

CREATE TRIGGER trg_check_conversation_participant
BEFORE INSERT OR UPDATE ON public.conversation_participants
FOR EACH ROW
EXECUTE FUNCTION public.check_conversation_participant();

CREATE INDEX IF NOT EXISTS idx_conversation_participants_user_conv
ON public.conversation_participants (user_id, conversation_id);

CREATE INDEX IF NOT EXISTS idx_private_messages_conversation_created
ON public.private_messages (conversation_id, created_at DESC, id DESC);
