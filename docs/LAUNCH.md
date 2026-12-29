# Launch engine

The launch engine runs the marketing launch: a lucky number for every account, the weekly lucky-number draw, and two missions that add Premium days. The marketing plan it follows is "Waitlist, Lucky Draw & Onboarding Mission System" (2026-12-01).

The scheduler lives in `lib/domain/launch/`. `store.ts` reads and writes the tables, `outbox.ts` claims and renders emails, and `tick.ts` runs one pass. The email templates live in `lib/infra/email/templates/launch.ts`. The Premium grant function is in `supabase/migrations/20261206190100_launch_engine_functions.sql` and the current prize function is in `supabase/migrations/20261212171916_independent_launch_missions.sql`.

## Switching it on

Nothing happens until `premium_settings.launch_starts_at` is set and has passed. After that, every run of the 15-minute scheduler (`POST /api/v1/reminders/tick`, which runs reminders and the launch engine side by side) does this:

1. Enrolls eligible accounts with confirmed emails, including existing accounts. Each gets a lucky number from 1 to 999 (numbers repeat on purpose). Accounts confirmed before the mission deadline also get both missions.
2. If `premium_settings.waitlist_bonus_days` is above 0, an account whose email is on the confirmed waitlist also gets that many extra Premium days. It is 0 at launch; changing it affects accounts enrolled after the change.
3. Checks every started, unfinished mission and completes the ones that passed, then fails the ones whose window has closed.
4. Sends the emails that are due, at most 60 per run, 5 at a time.

`premium_settings.launch_join_ends_at` is the last join date. An account whose email was confirmed before it is enrolled, even if the next run comes a few minutes later. An account confirmed at or after it gets the normal trial and nothing else. People already enrolled keep their number and finish their missions, and prizes can still be granted. Empty means no last date. To end the campaign, set this date; clearing `launch_starts_at` instead stops missions, rewards and emails for everyone.

The trial length is still `premium_settings.welcome_days`. The plan is 7 days at launch.

## Missions

Both missions open at `premium_settings.launch_starts_at` and close exactly 14 days (336 hours) later. Everyone shares the deadline, including late signups. Either mission can be completed first. One earns 7 days of Premium and both earn 14 days. Each pays once, even when both pass in the same scheduler run.

| Mission | Goal | Reward |
| --- | --- | --- |
| `log_meals` | Log at least 3 meals on each of 2 different days in the user's time zone. Both the logged time and entry time must fall inside the campaign. Backfilled meals count toward their logged day. | 7 days of Premium |
| `invite_friends` | Have 2 friends accept the user's Circle invites during the campaign. | 7 days of Premium |

The launch instant counts and the closing instant is excluded. A delayed scheduler run checks qualifying activity before marking any unfinished missions failed. An unknown or missing time zone falls back to UTC. The join cutoff still controls the draw and waitlist bonus separately. Keep the launch start fixed once enrollment begins.

The migration adds missing missions for eligible participants and rechecks unfinished or previously failed missions against the shared window. Completed missions and existing grants stay intact.

Every reward goes through `grant_launch_premium`, which starts the grant when the user's latest production Premium grant ends (or now), so rewards never overlap a trial, a prize or each other. Each grant has its own `external_ref` (`launch_mission:<mission id>`, `launch_prize:<user id>`, `waitlist_bonus:<user id>`), so a retried run cannot grant twice.

## The draw and the prize

Lucky numbers live in `launch_participants.lucky_number`. To grant a prize after checking a winner's comment, the admin console calls:

```sql
SELECT public.grant_launch_prize('<winner email>', '<admin email>');
```

It returns `granted`, `no_account` (no account with that email), `not_enrolled` (the account has not been enrolled yet, usually an unconfirmed email) or `already_granted`. A grant adds 30 days of Premium after the user's current Premium. The next run sends the prize email.

Winning leaves mission progress and deadlines unchanged. `completeMission` and `grant_launch_prize` both lock the `launch_participants` row first so simultaneous rewards stack. See `lib/domain/launch/__tests__/prize-race.db.test.ts`.

## Emails

Each email is claimed by setting its `*_sent_at` column before it is sent, so two runs never send the same email. When every provider is over quota (a rate-limit error) or none can be reached (`EmailProviderUnreachableError`), the claim is undone and the run stops sending, so sign-in codes keep the remaining quota and the email goes out on a later run. A permanent refusal (a bounced, suppressed or rejected address) stays marked, is counted as failed and is not retried, and the run moves on to the next email.

| Email | When | Column |
| --- | --- | --- |
| Prize | after `grant_launch_prize` | `launch_participants.prize_email_sent_at` |
| Mission complete | a mission passes | `launch_missions.completion_email_sent_at` |
| Welcome + lucky number | after enrollment | `launch_participants.welcome_email_sent_at` |
| Mission reminder | 48 hours or less left on an unfinished mission | `launch_missions.reminder_email_sent_at` |

Emails go out in that order of priority, in the user's `preferred_locale`. The welcome email mentions the welcome trial, with its real length, only while the account's `welcome:<user id>` grant is active, and briefly mentions missions only while a mission is still open. Mission reminders carry the specific goals and deadline. The prize email shows the winner's lucky number. The meal mission email mentions the Circle mission only while that mission is still open. Reminders show the time left and the shared deadline in the user's time zone. Review any admin-edited launch emails for old weekly rules. The welcome template uses `{{offer_intro}}`, `{{offer_benefit}}` and `{{offer_ending}}` to highlight the benefit, and `{{mission_details}}` for the invitation. Existing edits can still use the combined `{{welcome_offer}}`. The prize template supports `{{lucky_number}}` and the meal mission template supports `{{circle_mission}}`. Both reminders require `{{deadline}}` and support `{{time_left}}` (docs/EMAIL.md, "Editable templates").

The waitlist launch announcement is not part of the engine: it is a campaign in the admin console's Email tab, sent to the confirmed waitlist in batches the founder chooses.

## Storage

Against the 500 MB database plan: a `launch_participants` row is about 160 B with its primary key and lucky-number index, and each account has at most two `launch_missions` rows of about 250 B each with the unique and partial indexes, so about 660 B per account: 10,000 accounts take about 6.6 MB. `email_templates` holds a fixed 28 rows (14 emails × 2 languages); the built-in versions total about 84 KB of text (the largest row about 4 KB), and an admin override adds at most as much again, so it stays under 200 KB.

## Admin queries

```sql
SELECT u.email, p.lucky_number, p.enrolled_at, p.prize_granted_at
FROM public.launch_participants AS p
JOIN auth.users AS u ON u.id = p.user_id
WHERE p.lucky_number = $1;
```
