CREATE UNIQUE INDEX uq_notifications_reference_event
ON public.notifications (recipient_id, sender_id, type, reference_id)
WHERE reference_id IS NOT NULL;
