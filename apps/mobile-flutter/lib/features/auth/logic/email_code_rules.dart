/// The code lengths GoTrue can be configured with (`otp_length`, clamped to
/// 6–10). The field takes any of them rather than one fixed length: the hosted
/// dev project sends 8 digits while `supabase/config.toml` says 6, and a field
/// capped below the project's real length would lock every email sign-in out.
/// Mirrors `EMAIL_CODE_MIN_LENGTH` / `EMAIL_CODE_MAX_LENGTH` on the web.
const int kEmailCodeMinLength = 6;
const int kEmailCodeMaxLength = 10;

/// Matches Supabase's per-address cooldown (60 s hosted default): a resend
/// sooner than this is refused upstream, so the button waits it out.
const int kResendCooldownSeconds = 60;
