# Launch engine

The launch engine runs the marketing launch: a lucky number for every account, the weekly lucky-number draw, and two missions that add Premium days. The marketing plan it follows is "Waitlist, Lucky Draw & Onboarding Mission System" (2026-12-01).

Code: `lib/domain/launch/` (`store.ts` reads and writes the tables, `outbox.ts` claims and renders emails, `tick.ts` runs one pass). Emails: `lib/infra/email/templates/launch.ts`. SQL functions: `supabase/migrations/20261206190100_launch_engine_functions.sql`.

## Switching it on

Nothing happens until `premium_settings.launch_starts_at` is set and has passed. After that, every run of the 15-minute scheduler (`POST /api/v1/reminders/tick`, which runs reminders and the launch engine side by side) does this:

1. Enrolls every account with a confirmed email that is not enrolled yet: a lucky number from 1 to 999 (numbers repeat on purpose) and Mission 1 starting at that moment. Accounts that exist at launch are enrolled on the first run, so they get the same treatment as new sign-ups.
2. If `premium_settings.waitlist_bonus_days` is above 0, an account whose email is on the confirmed waitlist also gets that many extra Premium days. It is 0 at launch; changing it affects accounts enrolled after the change.
3. Checks every started, unfinished mission and completes the ones that passed, then fails the ones whose window has closed.
4. Sends the emails that are due, at most 60 per run, 5 at a time.

`premium_settings.launch_join_ends_at` is the last join date. An account whose email was confirmed before it is enrolled, even if the next run comes a few minutes later. An account confirmed at or after it gets the normal trial and nothing else. People already enrolled keep their number and finish their missions, and prizes can still be granted. Empty means no last date. To end the campaign, set this date; clearing `launch_starts_at` instead stops missions, rewards and emails for everyone.

The trial length is still `premium_settings.welcome_days`. The plan is 7 days at launch.

## Missions

| Mission | Window | Passes when | Reward |
| --- | --- | --- | --- |
| `log_meals` | 7 days from enrollment | at least 2 days, in the user's time zone, with at least 3 meals each; meals logged for a past day (`is_backfilled`) don't count, and a meal logged for a future day counts only once that time has come | 7 days of Premium, then `invite_friends` starts |
| `invite_friends` | 7 days from Mission 1's completion | 2 friendships the user requested were accepted inside the window | 7 days of Premium |

A mission that fails is final: there is no second Mission 1, and Mission 2 only exists after Mission 1 passes. An unknown or missing time zone counts days in UTC.

Every reward goes through `grant_launch_premium`, which starts the grant when the user's latest production Premium grant ends (or now), so rewards never overlap a trial, a prize or each other. Each grant has its own `external_ref` (`launch_mission:<mission id>`, `launch_prize:<user id>`, `waitlist_bonus:<user id>`), so a retried run cannot grant twice.

## The draw and the prize

Lucky numbers live in `launch_participants.lucky_number`. To grant a prize after checking a winner's comment, the admin console calls:

```sql
SELECT public.grant_launch_prize('<winner email>', '<admin email>');
```

It returns `granted`, `no_account` (no account with that email), `not_enrolled` (the account has not been enrolled yet, usually an unconfirmed email) or `already_granted`. A grant adds 30 days of Premium after the user's current Premium and moves every unfinished mission to start when the prize ends, with a fresh window. The next run sends the prize email.

Progress made before the prize does not carry over, even when the user met the goal minutes earlier and the tick had not completed the mission yet: the prize email says missions start again from the beginning. `completeMission` and `grant_launch_prize` both lock the `launch_participants` row first, so they run one after the other for the same user and cannot deadlock, and `completeMission` only completes a mission whose window has started. `lib/domain/launch/__tests__/prize-race.db.test.ts` runs both orders against a real database.

## Emails

Each email is claimed by setting its `*_sent_at` column before it is sent, so two runs never send the same email. When every provider is over quota (a rate-limit error) or none can be reached (`EmailProviderUnreachableError`), the claim is undone and the run stops sending, so sign-in codes keep the remaining quota and the email goes out on a later run. A permanent refusal (a bounced, suppressed or rejected address) stays marked, is counted as failed and is not retried, and the run moves on to the next email.

| Email | When | Column |
| --- | --- | --- |
| Prize | after `grant_launch_prize` | `launch_participants.prize_email_sent_at` |
| Mission complete | a mission passes | `launch_missions.completion_email_sent_at` |
| Welcome + lucky number | after enrollment | `launch_participants.welcome_email_sent_at` |
| Mission reminder | 48 hours or less left on an unfinished mission | `launch_missions.reminder_email_sent_at` |

Emails go out in that order of priority, in the user's `preferred_locale`. Their text can be edited in the admin console (docs/EMAIL.md, "Editable templates").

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
