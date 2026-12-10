CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT,
  message TEXT NOT NULL,
  reference_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  CONSTRAINT check_notification_not_self
    CHECK (sender_id <> recipient_id),
  CONSTRAINT check_notification_type
    CHECK (type IN ('say_hi', 'room_created')),
  CONSTRAINT check_notification_read_state
    CHECK (
      (is_read = false AND read_at IS NULL)
      OR
      (is_read = true AND read_at IS NOT NULL)
    ),
  CONSTRAINT check_notification_expiration
    CHECK (is_read = true OR expires_at IS NULL)
);

CREATE INDEX idx_notifications_recipient_created
ON public.notifications (recipient_id, created_at DESC);

CREATE INDEX idx_notifications_recipient_unread
ON public.notifications (recipient_id, is_read, created_at DESC)
WHERE is_read = false;

CREATE INDEX idx_notifications_expiration
ON public.notifications (expires_at)
WHERE expires_at IS NOT NULL;
