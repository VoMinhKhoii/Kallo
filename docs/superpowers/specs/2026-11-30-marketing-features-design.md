# Marketing Features — Waitlist, Lucky Draw & Mission System

**Date:** 2026-11-30  
**Status:** Approved  
**Approach:** Lightweight — DB columns + cron job (Approach A)

---

## Overview

A pre-registration funnel that captures emails before users create a Kallo account, runs a weekly lucky-number giveaway on social media, and uses a mission system to retain new users through their first three weeks.

**User journeys:**

- **Regular new user:** 7-day trial → Mission 1 (log meals) → Mission 2 (invite friends)
- **Giveaway winner:** 30-day prize → then Mission 1 → Mission 2 (after prize expires)

---

## 1. Data Model

### `waitlist` table (new)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `email` | text unique | |
| `lucky_number` | int (1–600) | Generated at account creation, not at waitlist signup |
| `created_at` | timestamptz | |
| `converted_at` | timestamptz | Set when user creates Kallo account |
| `user_id` | uuid FK → auth.users | Null until converted |
| `prize_granted_at` | timestamptz | Null until admin grants prize; used for idempotency |

### `trial_missions` table (new)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK → auth.users | |
| `mission_slug` | text | `'log_3_meals_2_days'` or `'invite_2_friends'` |
| `status` | text | `'pending'` \| `'completed'` \| `'failed'` |
| `mission_starts_at` | timestamptz | Deferred to `prize_expires_at` for winners |
| `mission_ends_at` | timestamptz | `mission_starts_at + 7 days` |
| `completed_at` | timestamptz | |
| `extension_granted_at` | timestamptz | Set when +7 day entitlement is inserted |

### `entitlement_grants` (existing)
No schema changes — extend by inserting a new row or updating `expires_at` per existing patterns in `lib/domain/billing/`.

---

## 2. Landing Page

**Route:** `/[locale]/waitlist`  
**Type:** Public, no auth required

- Single email input form + submit button
- On submit: insert row into `waitlist` (email only, no lucky number yet)
- Success state: "Check your inbox!" message
- Rate limited by IP (existing `lib/` rate limiting infrastructure)
- Duplicate email → silent success (do not leak whether email exists)

---

## 3. Email Flow

All emails use existing Cloudflare Email Sending infrastructure (`lib/infra/email/`). New templates added as plain HTML builders following existing pattern in `lib/infra/email/templates/`.

### Email 1 — Activation / Welcome (with lucky number)

**Trigger:** User creates Kallo account → Supabase auth hook fires → `lib/infra/email/auth-email.ts` already handles this path. Extend to also check `waitlist` table by email.

**On match:**
1. Set `waitlist.user_id` and `waitlist.converted_at`
2. Generate `lucky_number` (random int 1–600, store in `waitlist`)
3. Create Mission 1 row in `trial_missions` with `mission_starts_at = now()`
4. Send activation email with lucky number

**Content:**
- Account confirmed
- Lucky number displayed prominently
- Instructions: comment this number on Kallo's weekly social post
- Link to app
- Brief mention of 7-day trial

### Email 2 — Prize Winner (admin-triggered)

Sent via admin endpoint. See Section 4.

### Email 3 — Mission 1 Completed

**Trigger:** Cron job detects Mission 1 passed  
**Content:** "Bạn vừa mở khóa thêm 7 ngày premium!"

### Email 4 — Mission 2 Completed

**Trigger:** Friend accept count reaches 2  
**Content:** "Bạn vừa mở khóa thêm 7 ngày premium!"

### Email 5 — Mission Reminder (optional)

**Trigger:** Cron job, 2 days before `mission_ends_at`, if mission still `pending`  
**Content:** Nudge to complete before window closes

---

## 4. Mission System

### Mission 1 — "Log đủ 3 bữa, 2 ngày"

- **Window:** 7 days from `mission_starts_at`
- **Condition:** At least 2 days within the window where user logged ≥ 3 meals
- **Check:** Nightly cron job queries `meal_logs`, counts qualifying days per user
- **On pass:** Mark `completed`, insert +7 day entitlement grant, create Mission 2 row, send Email 3
- **On fail:** Window expired without meeting condition → mark `failed`, no extension. User keeps remaining trial days.

### Mission 2 — "Mời 2 bạn vào circle"

- **Unlocked:** Only created when Mission 1 → `completed`
- **Window:** 7 days from Mission 2 `mission_starts_at`
- **Condition:** 2 referral invites accepted (friends join circle)
- **Check:** Event-based — when a friend accepts an invite, check if the inviter has a pending Mission 2, increment count, auto-complete if count ≥ 2
- **On pass:** Mark `completed`, insert +7 day entitlement grant, send Email 4
- **On fail:** Window expires → mark `failed`

### State machine

```
pending → completed  (cron for M1, event for M2)
pending → failed     (cron, window expired)
```

Mission 2 row is only created after Mission 1 reaches `completed`.

---

## 5. Admin Prize Flow

### `POST /api/admin/giveaway/send-prize`

Protected by existing admin auth pattern. Body: `{ "email": "winner@example.com" }`

Steps:
1. Lookup `waitlist` by email — return 404 if not found or not yet converted (`user_id` null)
2. Check `prize_granted_at` — if already set, return 409 Conflict (idempotency guard)
3. Calculate prize window:
   - If user has active entitlement → `prize_starts_at` = current `expires_at`
   - Otherwise → `prize_starts_at` = now
   - `prize_ends_at` = `prize_starts_at + 30 days`
4. Insert entitlement grant for 30 days
5. Set `waitlist.prize_granted_at = now()`
6. Update any pending `trial_missions` rows: set `mission_starts_at = prize_ends_at`
7. Send prize email

### `GET /api/admin/giveaway/lookup?number=42`

Returns list of `{ email, user_id, converted_at }` for all waitlist entries with that lucky number. Admin uses this to verify before granting prize.

---

## 6. Complete Flow Diagram

```
Landing page /waitlist
      ↓ submit email
waitlist table (email only)
      ↓
User creates Kallo account
      ↓ auth hook
Activation email sent + lucky_number generated (1–600)
waitlist.user_id linked, Mission 1 created (starts now)
      ↓
[Weekly] Admin posts winning number on social
      ↓ user comments number, DMs page with screenshot
Admin verifies → calls POST /api/admin/giveaway/send-prize
      ↓
Prize email sent, +30 days entitlement, Mission 1 start deferred
      ↓ (or immediately for non-winners)
Mission 1 window (7 days): log 3 meals on 2 days
      ↓ cron detects pass
+7 days unlocked, Mission 2 created
      ↓
Mission 2 window (7 days): 2 friends accept circle invite
      ↓ event detects pass
+7 days unlocked
```

---

## 7. Out of Scope

- In-app mission progress UI (email notifications only for now)
- Automated social media posting
- Winner leaderboard or history page
- Self-service prize claiming by user (admin-only flow intentional)
