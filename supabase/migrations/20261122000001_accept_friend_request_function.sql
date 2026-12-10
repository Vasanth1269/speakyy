CREATE OR REPLACE FUNCTION public.accept_friend_request(
  p_request_id UUID,
  p_recipient_id UUID
)
RETURNS TABLE (
  success BOOLEAN,
  status TEXT,
  friendship_user_one_id UUID,
  friendship_user_two_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request public.friend_requests%ROWTYPE;
  v_user_one_id UUID;
  v_user_two_id UUID;
BEGIN
  SELECT *
  INTO v_request
  FROM public.friend_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'not_found', NULL::UUID, NULL::UUID;
    RETURN;
  END IF;

  IF v_request.recipient_id <> p_recipient_id THEN
    RETURN QUERY SELECT FALSE, 'forbidden', NULL::UUID, NULL::UUID;
    RETURN;
  END IF;

  IF v_request.sender_id < v_request.recipient_id THEN
    v_user_one_id := v_request.sender_id;
    v_user_two_id := v_request.recipient_id;
  ELSE
    v_user_one_id := v_request.recipient_id;
    v_user_two_id := v_request.sender_id;
  END IF;

  INSERT INTO public.friendships (user_one_id, user_two_id)
  VALUES (v_user_one_id, v_user_two_id)
  ON CONFLICT (user_one_id, user_two_id) DO NOTHING;

  DELETE FROM public.friend_requests
  WHERE id = p_request_id;

  RETURN QUERY
  SELECT TRUE, 'accepted', v_user_one_id, v_user_two_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_friend_request(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_friend_request(UUID, UUID) TO service_role;
