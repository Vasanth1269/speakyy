CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id),
  title TEXT NOT NULL,
  language TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.room_members (
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  is_owner BOOLEAN NOT NULL DEFAULT false,
  role TEXT NOT NULL DEFAULT 'listener' CHECK (role IN ('owner', 'speaker', 'listener')),
  stage_request_status TEXT NOT NULL DEFAULT 'none' CHECK (stage_request_status IN ('none', 'pending', 'approved', 'rejected')),
  stage_request_direction TEXT DEFAULT NULL CHECK (
    stage_request_direction IS NULL OR stage_request_direction IN ('listener_to_owner', 'owner_to_listener')
  ),
  stage_request_cooldown_until TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);
