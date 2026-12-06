CREATE OR REPLACE FUNCTION public.grant_launch_premium(
  p_user_id uuid,
  p_external_ref text,
  p_product_id text,
  p_days integer
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start timestamptz;
  v_expires timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended('launch_premium:' || p_user_id::text, 0)
  );

  SELECT g.expires_at INTO v_expires
  FROM public.entitlement_grants AS g
  WHERE g.source = 'promo'
    AND g.external_ref = p_external_ref
    AND g.environment = 'production';
  IF FOUND THEN
    RETURN v_expires;
  END IF;

  SELECT max(g.expires_at) INTO v_start
  FROM public.entitlement_grants AS g
  WHERE g.user_id = p_user_id
    AND g.entitlement_key = 'premium'
    AND g.environment = 'production'
    AND g.status = 'active'
    AND g.expires_at IS NOT NULL;
  v_start := greatest(coalesce(v_start, now()), now());
  v_expires := v_start + make_interval(days => p_days);

  INSERT INTO public.entitlement_grants (
    user_id, entitlement_key, source, environment, product_id,
    starts_at, expires_at, status, will_renew, external_ref
  )
  SELECT
    p_user_id, 'premium', 'promo', env.name, p_product_id,
    v_start, v_expires, 'active', false, p_external_ref
  FROM (VALUES ('production'), ('sandbox')) AS env(name)
  ON CONFLICT (source, external_ref, environment) DO NOTHING;

  RETURN v_expires;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_launch_premium(uuid, text, text, integer)
  FROM PUBLIC, anon, authenticated;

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
  v_expires timestamptz;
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

  v_expires := public.grant_launch_premium(
    v_user_id, 'launch_prize:' || v_user_id::text, 'launch_prize', 30
  );

  UPDATE public.launch_participants
  SET prize_granted_at = now(),
      prize_granted_by_email = p_admin_email
  WHERE user_id = v_user_id;

  UPDATE public.launch_missions
  SET starts_at = v_expires,
      ends_at = v_expires + (ends_at - starts_at),
      reminder_email_sent_at = NULL
  WHERE user_id = v_user_id
    AND status = 'pending';

  RETURN 'granted';
END;
$$;

REVOKE ALL ON FUNCTION public.grant_launch_prize(text, text)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.queue_waitlist_launch_emails(p_count integer)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH picked AS (
    SELECT w.id
    FROM public.waitlist_signups AS w
    WHERE w.confirmed_at IS NOT NULL
      AND w.launch_email_queued_at IS NULL
    ORDER BY w.confirmed_at
    LIMIT greatest(p_count, 0)
    FOR UPDATE SKIP LOCKED
  ),
  queued AS (
    UPDATE public.waitlist_signups AS w
    SET launch_email_queued_at = now()
    FROM picked
    WHERE w.id = picked.id
    RETURNING 1
  )
  SELECT count(*)::integer FROM queued;
$$;

REVOKE ALL ON FUNCTION public.queue_waitlist_launch_emails(integer)
  FROM PUBLIC, anon, authenticated;
