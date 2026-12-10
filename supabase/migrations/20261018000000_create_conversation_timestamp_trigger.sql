CREATE OR REPLACE FUNCTION public.update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.conversations
  SET updated_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_conversation_timestamp ON public.private_messages;

CREATE TRIGGER trg_update_conversation_timestamp
AFTER INSERT ON public.private_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_conversation_timestamp();
