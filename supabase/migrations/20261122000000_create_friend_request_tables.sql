CREATE TABLE public.friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT check_friend_request_not_self
    CHECK (sender_id <> recipient_id)
);

CREATE UNIQUE INDEX uq_friend_requests_user_pair
ON public.friend_requests (
  LEAST(sender_id, recipient_id),
  GREATEST(sender_id, recipient_id)
);

CREATE INDEX idx_friend_requests_recipient_created
ON public.friend_requests (recipient_id, created_at DESC);

CREATE TABLE public.friendships (
  user_one_id UUID NOT NULL REFERENCES public.profiles(id),
  user_two_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_one_id, user_two_id),
  CONSTRAINT check_friendship_not_self
    CHECK (user_one_id <> user_two_id),
  CONSTRAINT check_friendship_canonical_order
    CHECK (user_one_id < user_two_id)
);

CREATE INDEX idx_friendships_user_one
ON public.friendships (user_one_id);

CREATE INDEX idx_friendships_user_two
ON public.friendships (user_two_id);
