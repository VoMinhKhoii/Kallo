CREATE OR REPLACE FUNCTION public.grant_launch_prize(
  p_email text,
  p_admin_email text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_prize_granted_at timestamptz;
BEGIN
  SELECT u.id INTO v_user_id
  FROM auth.users AS u
  WHERE lower(u.email) = lower(btrim(p_email))
    AND u.deleted_at IS NULL
  ORDER BY u.created_at
  LIMIT 1;
  IF v_user_id IS NULL THEN
    RETURN 'no_account';
  END IF;

  SELECT p.prize_granted_at INTO v_prize_granted_at
  FROM public.launch_participants AS p
  WHERE p.user_id = v_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'not_enrolled';
  END IF;
  IF v_prize_granted_at IS NOT NULL THEN
    RETURN 'already_granted';
  END IF;

  PERFORM public.grant_launch_premium(
    v_user_id, 'launch_prize:' || v_user_id::text, 'launch_prize', 30
  );

  UPDATE public.launch_participants
  SET prize_granted_at = now(),
      prize_granted_by_email = p_admin_email
  WHERE user_id = v_user_id;

  RETURN 'granted';
END;
$$;

REVOKE ALL ON FUNCTION public.grant_launch_prize(text, text)
  FROM PUBLIC, anon, authenticated;

WITH campaign AS (
  SELECT launch_starts_at AS starts_at,
         launch_starts_at + interval '336 hours' AS ends_at
  FROM public.premium_settings
  WHERE id = 1 AND launch_starts_at IS NOT NULL
)
INSERT INTO public.launch_missions (user_id, kind, starts_at, ends_at)
SELECT p.user_id, mission.kind, c.starts_at, c.ends_at
FROM public.launch_participants AS p
JOIN auth.users AS u ON u.id = p.user_id
CROSS JOIN campaign AS c
CROSS JOIN (VALUES ('log_meals'), ('invite_friends')) AS mission(kind)
WHERE u.email_confirmed_at < c.ends_at
ON CONFLICT (user_id, kind) DO UPDATE
SET starts_at = EXCLUDED.starts_at,
    ends_at = EXCLUDED.ends_at,
    status = 'pending',
    reminder_email_sent_at = NULL
WHERE launch_missions.status <> 'completed';

UPDATE public.launch_missions AS m
SET status = 'failed'
FROM public.premium_settings AS s, auth.users AS u
WHERE s.id = 1 AND u.id = m.user_id
  AND u.email_confirmed_at >= s.launch_starts_at + interval '336 hours'
  AND m.status = 'pending';
