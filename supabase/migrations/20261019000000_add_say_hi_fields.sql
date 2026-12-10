-- Add initiated_by to record who started the conversation via Say Hi.
-- NULL for legacy conversations whose initiator is unknown.
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS initiated_by UUID REFERENCES public.profiles(id);

-- Enforce: the initiator, when set, must be one of the two conversation participants.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'check_conversation_initiator_is_participant'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT check_conversation_initiator_is_participant
      CHECK (
        initiated_by IS NULL
        OR initiated_by = user_one_id
        OR initiated_by = user_two_id
      );
  END IF;
END $$;

-- Add is_say_hi flag to private_messages to reliably identify the greeting message
-- without relying on content comparison.
ALTER TABLE public.private_messages
  ADD COLUMN IF NOT EXISTS is_say_hi BOOLEAN NOT NULL DEFAULT false;

-- At most one say-hi message per conversation (covers both directions).
-- A unique partial index is safe against concurrent duplicate insertions.
CREATE UNIQUE INDEX IF NOT EXISTS uq_conversations_say_hi_message
  ON public.private_messages (conversation_id)
  WHERE is_say_hi = true;
