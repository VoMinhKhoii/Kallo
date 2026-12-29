CREATE FUNCTION public.remove_voice_review_on_withdrawal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.voice_review_samples WHERE user_id = NEW.user_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_voice_review_on_withdrawal() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER voice_review_withdrawal
AFTER UPDATE OF age, ai_processing_consented_at ON public.user_profiles
FOR EACH ROW
WHEN (NEW.age IS NULL OR NEW.age < 18 OR NEW.ai_processing_consented_at IS NULL)
EXECUTE FUNCTION public.remove_voice_review_on_withdrawal();

CREATE FUNCTION public.reap_voice_review_samples()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.voice_review_samples
  WHERE expires_at <= now()
     OR (wav_base64 IS NULL AND consented_at < now() - interval '5 minutes');
$$;

REVOKE ALL ON FUNCTION public.reap_voice_review_samples() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reap_voice_review_samples() TO service_role;

SELECT cron.schedule(
  'reap-voice-review-samples-hourly',
  '14 * * * *',
  'SELECT public.reap_voice_review_samples();'
);
