CREATE OR REPLACE FUNCTION public.remove_voice_review_on_withdrawal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.voice_review_epoch := gen_random_uuid();
  DELETE FROM public.voice_review_samples WHERE user_id = NEW.user_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER voice_review_withdrawal
BEFORE UPDATE OF age, ai_processing_consented_at ON public.user_profiles
FOR EACH ROW
WHEN (NEW.age IS NULL OR NEW.age < 18 OR NEW.ai_processing_consented_at IS NULL)
EXECUTE FUNCTION public.remove_voice_review_on_withdrawal();
