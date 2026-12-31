CREATE FUNCTION public.clear_satisfied_group_requests()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.chat_group_requests AS r
  USING public.chat_group_links AS l
  WHERE r.link_id = l.id AND l.group_id = NEW.group_id AND r.user_id = NEW.user_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_satisfied_group_requests() FROM PUBLIC;

CREATE TRIGGER clear_satisfied_group_requests
AFTER INSERT ON public.chat_group_members
FOR EACH ROW EXECUTE FUNCTION public.clear_satisfied_group_requests();

CREATE FUNCTION public.cancel_blocked_group_requests()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.chat_group_requests AS r
  USING public.chat_group_links AS l
  WHERE r.link_id = l.id AND (
    (l.owner_id = NEW.blocker_id AND r.user_id = NEW.blocked_id)
    OR (l.owner_id = NEW.blocked_id AND r.user_id = NEW.blocker_id)
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_blocked_group_requests() FROM PUBLIC;

CREATE TRIGGER cancel_blocked_group_requests
AFTER INSERT ON public.user_blocks
FOR EACH ROW EXECUTE FUNCTION public.cancel_blocked_group_requests();
