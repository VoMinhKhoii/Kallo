# kallo-proxy

The Cloudflare Worker in front of the `kallo-prod` Cloud Run service. It runs on
`kallo.fit/*` and `*.kallo.fit/*` (`admin.kallo.fit` runs `kallo-admin`;
`media.kallo.fit` runs no Worker).

1. **Forwards allowed requests to Cloud Run** with the origin-lock header
   (`X-Origin-Verify`, which `proxy.ts` requires), `X-Forwarded-Host` and
   `X-Forwarded-Proto`. A visitor's own `X-Origin-Verify` is overwritten.
2. **Refuses per-IP floods on the anonymous surfaces** before they cost a Cloud
   Run request, using the Workers Rate Limiting binding:

| Surface | Paths | Limit per IP (IPv6: per /64) | Refusal |
|---|---|---|---|
| `auth` | `/api/supabase-proxy/auth/v1/*` except refresh | 100 / min | 429 in GoTrue's shape (`over_request_rate_limit`) |
| `auth-refresh` | `POST …/auth/v1/token?grant_type=refresh_token` | 600 / min | **503** `service_unavailable`: a 429 would sign the user out |
| `waitlist` | `/api/v1/waitlist`, `/api/v1/waitlist/confirm` | 100 / min | 429 `RATE_LIMITED` envelope |
| `healthz` | `/api/healthz` | 100 / min | same |
| `csp-report` | `/api/csp-report` | 100 / min | same |
| `invite` | `GET /api/v1/invites/{ref}`, `/api/og/invite/{ref}`, `/api/v1/groups/invite/{slug}` | 100 / min | same |
| `barcode-image` | `/api/v1/barcode/image/{code}` | 100 / min | same |

3. **Runs the meal-reminder cron** (see "Reminder cron" below).
4. **Serves crawlers cached copies of public pages** (see "Crawler copies"
   below).

5. **Returns 404 at the edge** for dotenv, version control, `.DS_Store`,
   credential file, PHP and WordPress probes before rate limiting or fetching.
   The check decodes the path once, ignores case and query strings, and skips
   `/api/`, `/_next/`, `/data/` and `/.well-known/`. Localized probes such as
   `/en/app/.env.local` still match.

Every flood refusal carries `Retry-After: 60` and is the exact shape the app itself
answers with, so no client knows the edge exists.

**These are flood breakers, never the real limit.** Carrier NAT puts many real
users behind one address, and Workers rate limits are counted per Cloudflare
location, approximately. The app's own limiter (`docs/RATE_LIMITING.md`) stays
the authority. When the binding fails, or a request has no `cf-connecting-ip`,
the Worker forwards rather than refuses.

Code: `src/worker.ts`; tests: `src/__tests__/worker.test.ts` (run by the root
`bun run test`). It has no package dependencies; it imports one file from the
app, `lib/infra/http/accept.ts` (no imports of its own), which wrangler
bundles. `wrangler` is only needed to deploy.

## Deploy

Not deployed by CI. From this folder, with a Cloudflare login that can edit
Workers on the account:

```bash
cd apps/kallo-proxy
bunx wrangler deploy --dry-run   # bundles and prints the bindings; changes nothing
bunx wrangler deploy
bunx wrangler deployments list   # the new version is on top
```

Check it right after:

```bash
curl -sI https://kallo.fit/en | head -1                    # 200: forwarding works
for i in $(seq 1 105); do curl -s -o /dev/null -w '%{http_code}\n' https://kallo.fit/api/healthz; done | sort | uniq -c
# mostly 200, then 429s once the minute's 100 are spent
```

**Rollback:** `bunx wrangler rollback` returns to the previous version (the
pre-repo pass-through), or **Workers & Pages → kallo-proxy → Deployments** in
the dashboard.

## Crawler copies

Cloud Run scales to zero, so a crawler that asks for many pages at once waits
for an instance to start: Ahrefs measured 2 to 20 s to first byte on
2026-11-23, against under 1 s when warm. AI assistants fetching a page live
give up on waits like that.

So a crawler (user agent with `bot`, `crawl`, `spider`, `ChatGPT-User`,
`Claude-User`, `Perplexity-User` and a few others) asking for a public page
gets it from Cloudflare's cache, kept for a day. Public pages are the
prerendered sections: `/{en,vi}/` + `calories`, `tools`, `compare`,
`alternatives`, `docs`, `data`. The landing page and pricing are left out
because they are rendered per request. The cache key is the URL alone, so a
request goes to the origin whenever anything else would change the answer:
a cookie, an `Authorization` header, a query string, a trailing slash (Next
redirects it), a host other than `kallo.fit`, Next's navigation headers
(`RSC`, `Next-Router-*`), or an `Accept` header the origin would answer with
Markdown (the docs pages negotiate; the Worker uses the same parser,
`lib/infra/http/accept.ts`). So does any browser (`Sec-Fetch-Mode` or
`Sec-CH-UA` present), whatever its user agent says. If the origin redirects a
cached request, the Worker takes `_edge=crawler` out of the `Location`.

People never get these copies. The cached fetch adds `?_edge=crawler` to the
origin URL, so its cache entry sits at an address no browser request uses.
That matters after a deploy: a day-old copy can name script files the new
build no longer has, which a crawler doesn't care about and a person would.
Only 2xx answers are cached, and Cloudflare drops the locale cookie from the
cached copy. Nothing needs purging on deploy.

Check it after deploying (run it twice; the second answer should carry an
`age` header):

```bash
curl -s -o /dev/null -D - -A 'GPTBot/1.2' https://kallo.fit/en/calories/pho | grep -iE '^(age|cf-cache-status)'
curl -s -o /dev/null -D - https://kallo.fit/en/calories/pho | grep -i '^age'   # a browser: no age header
```

## Reminder cron

`triggers.crons` in `wrangler.jsonc` fires `scheduled()` every 15 minutes (UTC
:00/:15/:30/:45), which POSTs `https://$ORIGIN/api/v1/reminders/tick` with
`X-Origin-Verify`, `Authorization: Bearer $REMINDER_TICK_SECRET` and
`User-Agent: kallo-cron/1.0` so latency metrics can identify cron traffic. The app
works out who is at a checkpoint on their own clock (`docs/NOTIFICATIONS.md` →
"Reminders"). Cloudflare cron triggers fire on time; GitHub Actions' schedule
is best-effort and often late, which is why the tick lives here. A failed or
missed tick is retried by the next one: each checkpoint stays open 90 minutes.

One-time setup, after the Cloud Run secret `kallo-prod-reminder-tick-secret`
exists (`docs/GOOGLE_CLOUD_RUN.md` → "Meal reminders"):

```bash
cd apps/kallo-proxy
gcloud secrets versions access latest --secret=kallo-prod-reminder-tick-secret \
  | bunx wrangler secret put REMINDER_TICK_SECRET
bunx wrangler deploy            # registers the cron trigger
```

Without `REMINDER_TICK_SECRET` the cron logs `reminder tick skipped` and calls
nothing. Watch it under **Workers & Pages → kallo-proxy → Logs** (each run logs
the tick's summary: candidates, due, sent, skipped, waiting, delivered). To
stop reminders without a deploy, delete the Worker secret
(`bunx wrangler secret delete REMINDER_TICK_SECRET`).

### Make `ORIGIN_SECRET` a secret

Before this Worker came into the repo, `ORIGIN_SECRET` was a plain-text
variable set in the dashboard. `keep_vars: true` in `wrangler.jsonc` keeps a
deploy from deleting it. To turn it into an encrypted secret without downtime:
**Workers & Pages → kallo-proxy → Settings → Variables and Secrets →
`ORIGIN_SECRET` → Edit → Type: Secret → Deploy** (same value). After that,
rotate it with `bunx wrangler secret put ORIGIN_SECRET`, and update the
`kallo-prod-origin-shared-secret` GCP secret at the same time
(`docs/PROD_DOMAIN_SETUP.md` "Rotating the origin secret").

### workers.dev is off

`workers_dev: false` turns off `kallo-proxy.<account>.workers.dev`. It was on
before, and it forwarded to Cloud Run with the origin-lock secret attached,
outside the zone's WAF. Nothing in Kallo uses that URL.

## Bot Fight Mode

**Recommendation: leave it off.** On the Free plan, Bot Fight Mode applies to
every request on the zone and **cannot be skipped** by WAF custom rules or Page
Rules (it does not run on the Ruleset Engine). It challenges traffic that looks
automated, and a challenge is an HTML page:

- the iOS app's API calls (`/api/v1/*`, `/api/analyze-meal`,
  `/api/supabase-proxy/*`) cannot solve it, so a person can fail to log a meal
  or to sign in;
- the server-to-server callers cannot either: Supabase's send-email hook
  (`/api/auth/send-email` — sign-up and reset mail stop) and the RevenueCat
  webhook (`/api/webhooks/revenuecat` — entitlements stop updating).

The per-IP breakers above, the app's own limits and the $10/day AI brake cover
what Bot Fight Mode would add. If bot filtering is wanted later, **Super Bot
Fight Mode** (Pro plan and up) can skip the API and webhook paths.

To check or change it: **Cloudflare dashboard → kallo.fit → Security → Bots**.
The **Bot Fight Mode** toggle is on that page. If you do turn it on, watch
**Security → Events** (filter: *Bot Fight Mode*) for `/api/` paths being
challenged, and turn it off again if any are.
