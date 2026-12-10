CREATE OR REPLACE FUNCTION public.get_private_message_unread_count(
  p_user_id UUID
)
RETURNS TABLE (
  unread_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(pm.id)::BIGINT AS unread_count
  FROM public.conversation_participants cp
  JOIN public.private_messages pm
    ON pm.conversation_id = cp.conversation_id
  LEFT JOIN public.private_messages lr
    ON lr.id = cp.last_read_message_id
   AND lr.conversation_id = cp.conversation_id
  WHERE cp.user_id = p_user_id
    AND pm.sender_id <> p_user_id
    AND (
      cp.last_read_message_id IS NULL
      OR pm.created_at > lr.created_at
      OR (
        pm.created_at = lr.created_at
        AND pm.id > lr.id
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.get_private_conversation_unread_counts(
  p_user_id UUID
)
RETURNS TABLE (
  conversation_id UUID,
  unread_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cp.conversation_id, COUNT(pm.id)::BIGINT AS unread_count
  FROM public.conversation_participants cp
  JOIN public.private_messages pm
    ON pm.conversation_id = cp.conversation_id
  LEFT JOIN public.private_messages lr
    ON lr.id = cp.last_read_message_id
   AND lr.conversation_id = cp.conversation_id
  WHERE cp.user_id = p_user_id
    AND pm.sender_id <> p_user_id
    AND (
      cp.last_read_message_id IS NULL
      OR pm.created_at > lr.created_at
      OR (
        pm.created_at = lr.created_at
        AND pm.id > lr.id
      )
    )
  GROUP BY cp.conversation_id
  HAVING COUNT(pm.id) > 0
  ORDER BY cp.conversation_id;
$$;

REVOKE ALL ON FUNCTION public.get_private_message_unread_count(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_private_message_unread_count(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.get_private_conversation_unread_counts(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_private_conversation_unread_counts(UUID) TO service_role;
