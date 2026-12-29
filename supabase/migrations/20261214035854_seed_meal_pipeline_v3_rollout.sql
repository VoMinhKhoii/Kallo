ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flag_audit ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feature_flags, public.feature_flag_audit TO service_role;

INSERT INTO public.feature_flags (
  key, label, description, enabled, rollout_pct, allow_user_ids, deny_user_ids
) VALUES (
  'meal_pipeline_v3',
  'Meal Pipeline v3 (Opus + Haiku)',
  'Single-call Opus parse, Haiku food-identity check, and 3-tier strict DB pricing.',
  true, 50, '{}'::uuid[], '{}'::uuid[]
)
ON CONFLICT (key) DO NOTHING;
