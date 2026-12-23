# GoRouter runbook

Operational reference for the three GoRouter surfaces. Keep this file next to
`DEPLOY.md`; `DEPLOY.md` covers setup and accounts, this file covers day-two
operations: deploy, rollback, backups, and incident triage.

## Hosts

| Surface | URL | Platform | Source | Cache / notes |
| --- | --- | --- | --- | --- |
| Landing + public playground | `https://gorouter.id` | Vercel | `adinurc27-hub/gorouter-landing`, branch `main` | Prerendered meta per route, `api/playground.js` serverless function |
| Customer console | `https://console.gorouter.id` | Cloudflare Pages (`gorouter-console`) | `adinurc27-hub/sumorouter-fe`, branch `main` | Pages Functions proxy `/api` and `/v1` to `BACKEND_URL`; `noindex` |
| Admin + API backend | `https://gorouter.biz.id` | Sumopod app (`103.179.67.88`) | Not in this repo | Admin UI at `/admin`; API at `/v1` |

DNS for `gorouter.id` (landing + console) lives at **Hostinger**; the apex
`gorouter.biz.id` (API + admin) still uses Sumopod DNS. Legacy hosts redirect
permanently: `www.gorouter.biz.id`, `www.gorouter.id`, `gorouter.ai.id`,
`www.gorouter.ai.id` ? `https://gorouter.id`; `console.gorouter.biz.id` ?
`https://console.gorouter.id` (Pages middleware).

## Deploy

### Landing (Vercel)

```powershell
cd D:\TNA\landing
npm run build          # also writes prerendered meta via scripts/prerender.mjs
npm run lint
git push origin main   # Vercel builds and promotes automatically
```

Verify after deploy:

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" https://gorouter.id/
curl.exe -s -o NUL -w "%{http_code}`n" https://gorouter.id/sitemap.xml
```

### Console (Cloudflare Pages)

```powershell
cd D:\TNA\console\sumorouter-fe
npm run build          # needs BACKEND_URL for a production-equivalent build
npm run lint
git push origin main   # Pages builds and deploys
```

Local build without `BACKEND_URL` prints `BACKEND_URL is not set` and produces an
SPA-only bundle. That warning is expected outside CI; production uses the Pages
environment variable.

### Admin / backend (Sumopod)

Out of scope for this repo. Use the Sumopod dashboard to restart or redeploy the
app. After any backend deploy, re-check:

- `https://gorouter.biz.id/api/auth/methods` → `200`
- `https://gorouter.biz.id/v1/models` → `200`

## Rollback

Order of preference: platform rollback first (fast, no build), then revert the
commit.

### Console (Cloudflare Pages)

1. Cloudflare dashboard → Workers & Pages → `gorouter-console` → Deployments.
2. Find the last known-good production deployment.
3. Use **Rollback to this deployment**.
4. Confirm `https://console.gorouter.id/` returns `200` and the login screen
   loads without console errors.

Git path (preferred for traceability):

```powershell
cd D:\TNA\console\sumorouter-fe
git log --oneline -10          # pick the last good commit
git revert <bad-commit>        # or: git reset --hard <good-commit> on a hotfix branch
git push origin main
```

### Landing (Vercel)

1. Vercel dashboard → project → Deployments.
2. Open the last good production deployment → **Promote to Production**.
3. Re-check `/`, `/models`, and one provider page, e.g. `/models/openai`.

Git path is the same `git revert` pattern as above. Remember that prerendered
meta only refreshes when the build runs, so a revert needs a new deploy.

### Backend (Sumopod)

Restart the app from the Sumopod dashboard. If a config change caused the
incident, restore the previous environment values first, then restart.

### What a rollback does *not* fix

- DNS records at Sumopod (CNAME `console`, CNAME `www`, apex A record)
- Cloudflare Pages environment variables (`BACKEND_URL`)
- Google OAuth redirect URIs and backend `site_url`
- Payment redirect URLs configured in Managed Payment (project **GoRuter**)

Those are configuration, not code. Change them deliberately and record the
change here.

## Backups and secrets

Secrets are **not** stored in this repository. This is only an inventory of where
each one lives and how to recover it.

| Item | Where it lives | Recovery |
| --- | --- | --- |
| `BACKEND_URL` | Cloudflare Pages → project → Settings → Variables (Production + Preview) | Re-enter the apex URL, then redeploy |
| Demo playground key (`GOROUTER_DEMO_KEY`) | Vercel → landing project → Environment Variables | Regenerate on the backend, update Vercel, redeploy |
| Playground base URL (`GOROUTER_BASE_URL`) | Vercel → landing project → Environment Variables | Set to the apex URL |
| Google OAuth client id/secret | Backend env at apex (Sumopod) | Recreate in Google Cloud Console, update backend, verify redirect URI `https://console.gorouter.id/api/auth/google/callback` |
| Session/JWT signing secret | Backend env at apex | Rotating it invalidates all sessions; announce before rotating |
| Sumopod Managed Payment API key/secret | Backend env at apex | Regenerate in the GoRuter project, update backend, restart |
| Sumopod webhook secret/token | Backend env at apex + provider webhook config | Rotate in both places at the same time |
| Sumopod dashboard logins | Password manager of the account owner | Accounts: Domains/Apps `adinurc27@gmail.com`, Managed Payment `cahyonuradi22@gmail.com` |

Storage rule: keep a copy of every value above in the owner's password manager.
Do not paste secrets into issues, commits, or chat. When rotating, update backend
first, verify, then revoke the old value.

## Fork sync with upstream

The console is a fork of `ariaseta/sumorouter-fe`. Remote `upstream` already
points at it.

```powershell
cd D:\TNA\console\sumorouter-fe
git fetch upstream
git log --oneline HEAD..upstream/main        # see what is new
git merge upstream/main                      # resolve conflicts in the pages we restyled
```

Conflict hotspots, because they were restyled locally: `src/components/Layout.tsx`,
`src/pages/QuickStart.tsx`, `src/pages/Credits.tsx`, `src/pages/Integrations.tsx`,
`src/pages/ApiDocs.tsx`, `src/pages/Models.tsx`, and `src/lib/format.ts`.

After merging, run `npm run build` and `npm run lint`, then smoke-test
`/quickstart`, `/models`, `/keys`, `/billing`, `/docs` on a preview deployment
before promoting to production.

## Incident triage

### Console returns 500 or blank page

1. `curl.exe -s -o NUL -w "%{http_code}" https://console.gorouter.id/`
2. Check Pages → Deployments → latest build log, then Functions logs.
3. Check `https://gorouter.biz.id/api/auth/methods`. If that fails, the backend is
   down and the console proxy is fine — restart the Sumopod app.
4. If only the new deploy is broken, roll back as above.

### Login works but data is empty

`/api/me` returning `401` means the token is missing or expired for that origin;
`502` means the Pages proxy reached nothing. Verify `BACKEND_URL` still points at
the apex and that the apex `/v1/models` responds.

### Payment paid but balance unchanged

1. Confirm the order exists in Billing history and its status.
2. Check the backend received the webhook at
   `https://console.gorouter.id/api/webhooks/sumopod/live` (Cloudflare Pages proxy ? backend apex).
3. A console return URL only changes the UI — it never credits balance. Credit
   always comes from the webhook.
4. If the webhook was missed, replay it from the Managed Payment dashboard.

### SEO traffic drops or pages missing from search

1. `https://gorouter.id/robots.txt` must allow crawling.
2. `https://gorouter.id/sitemap.xml` must list the affected URL.
3. Fetch the URL with `curl.exe` and confirm `<title>`, `canonical`, and
   `hreflang` are present in the **static** HTML (prerender output), not only
   after JavaScript runs.
4. Re-run the Vercel build if prerendered meta is stale.

## Monitoring

- GitHub Actions workflow `.github/workflows/uptime.yml` in the landing repo
  checks landing, console, API, console proxy, and sitemap every 6 hours and can
  be run manually. A failing run notifies the repository owner.
- Cloudflare Pages deployment history doubles as a change log for the console.
- Cloudflare Web Analytics is optional for the console. It needs a beacon token
  from the Cloudflare dashboard, added to the Pages project and referenced from
  `index.html`. It is not enabled yet because the console is private (`noindex`)
  and the value is limited.

## Docs sync

The API reference exists in two places and both must change together:

| Where | File |
| --- | --- |
| Console (logged-in) | `src/pages/ApiDocs.tsx` — `ENDPOINTS`, `ERRORS` |
| Landing (public, indexed) | `D:\TNA\landing\src\data\apiDocs.ts` — ID + EN copy |
| Landing quick start samples | `D:\TNA\landing\src\data\quickStart.ts` |
| Landing curated catalog | `D:\TNA\landing\src\data\models.json`, generated by `scripts/sync-catalog.mjs` (newest version per family); `scripts/sync-decision-models.mjs` refreshes the decision picks |

Whenever an endpoint, parameter, error code, or example model changes, update the
console file, the landing data file, and the sample snippets. Then verify
`https://gorouter.id/docs` and `https://console.gorouter.id/docs`.

## Email

Provider: **Sumopod Email SMTP** (`smtp.sumopod.com:465`, SSL/TLS). It is
configured in the apex admin under **Settings → Email**; no email secret lives in
this repository. The active sending domain is `gorouter.id` (migrated from
`gorouter.biz.id` on 2026-12-15); `support@gorouter.id` is the public support
contact.

DNS records for `gorouter.id` live at **Hostinger**:

| Type | Name | Purpose |
| --- | --- | --- |
| TXT | `trx_ke._domainkey` | DKIM key issued by Sumopod |
| TXT | `@` | `v=spf1 mx include:spf.kirim.email ~all` |
| TXT | `@` | `sumo-verification=…` |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:…` |
| TXT | `@` | `google-site-verification=…` for Google Postmaster Tools |

Google Postmaster Tools owns its verification record. Add the domain at
postmaster.google.com, copy the `google-site-verification` TXT value here, then
press **Verify** in Postmaster. There is no confirmation email — verification is
purely DNS. Health and reputation charts stay at "not enough data" until traffic
to Gmail builds up.

Sender address: `admin@gorouter.id`. SMTP credentials are created in Sumopod
→ Email SMTP → Credentials; the password is shown once, keep it in the password
manager. The admin panel stores the password encrypted — leaving the password
field blank on save keeps the stored value.

### `gorouter.id` email migration

- Added `gorouter.id` in Sumopod → Email SMTP → Custom Domain. Verification
  initially stayed **Pending** with `{"spf":false,"dkim":true,"validTxt":false}`
  even though public resolvers returned all records; retrying **Verify DNS
  settings** on 2026-12-15 returned `{"spf":true,"dkim":true,"validTxt":true}`
  and the domain became **Verified**.
- Admin → **Settings → Email** sender is `admin@gorouter.id`. A test on
  2026-12-15 returned `200 {"sent":true}`; Sumopod Activity Log showed
  **Delivered**, and Gmail "Show details" showed `mailed-by:
  eoj08rlx.indonesia.super.kirimemail.co` and `Signed by: gorouter.id`. The
  first message landed in Gmail Spam ("similar to messages that were identified
  as spam in the past") even though authentication passed — keep warming up the
  new domain and ask recipients to press **Not spam**.
- `gorouter.biz.id` remains verified in Sumopod as a fallback. If a
  `gorouter.id` sender fails with `502`, temporarily revert the sender to
  `admin@gorouter.biz.id` until Sumopod fixes the domain.
- Inbound mail is active via **Hostinger Email Starter Business Email**
  (order `68300322`, paid 2026-12-24 via QRIS, active until 2027-12-24).
  Mailbox: `support@gorouter.id`; alias: `admin@gorouter.id` → same mailbox.
  Password is stored DPAPI-encrypted at `$HOME\.gorouter\support-email.pw`.
- Hostinger DNS setup auto-added MX (`mx1/mx2.hostinger.com`), Hostinger DKIM
  CNAMEs (`hostingermail-a/b/c._domainkey`), autodiscover/autoconfig, and
  overwrote the old SPF/DMARC records. Restored after setup:
  - `@` TXT: `v=spf1 mx include:spf.kirim.email include:_spf.mail.hostinger.com ~all`
  - `trx_ke._domainkey` TXT: Sumopod DKIM (outbound `admin@gorouter.id`)
  - `@` TXT: `sumo-verification=…` and `google-site-verification=…`
  - `_dmarc` TXT: `v=DMARC1; p=none; rua=mailto:adinurc27@gmail.com`
  Do not let Hostinger's quick setup overwrite these without re-merging SPF/DKIM.
- IMAP/SMTP: `imap.hostinger.com:993` / `smtp.hostinger.com:465` (SSL).
  Tested send/receive to `support@gorouter.id` and alias `admin@gorouter.id`.
- The old `gorouter.biz.id` records remain on Sumopod DNS for the fallback
  sender.

When "password reset by email isn't available" appears, the mailer is disabled or
the credentials are wrong. Check **Settings → Email**, press **Kirim uji coba**,
then confirm `POST /api/auth/forgot-password` returns `200 {"ok":true}`. If email
is down, reset passwords from Admin → Users.

The account includes 1,000 email credits; top up from Sumopod → Email SMTP.

To rotate the SMTP password: create a new credential in Sumopod, paste it into
Settings → Email, save, send a test, then delete the old credential.

### Deliverability

All email templates (auth, security, billing, support) are customized in
Indonesian with a plain-text link fallback and a footer naming the site and its
URL. Keep them that way: very short emails containing a single link are what
phishing looks like, so extra context and a branded footer help filters. Use
**Kirim uji coba ke saya** inside a template to send it to your own address
before changing anything that affects customers.

Gmail decides spam placement mainly from sender reputation, and `gorouter.id`
is a new sending domain. Expect a warm-up period even when authentication passes.
Ways to speed it up:

- Ask recipients to open the message and press **Not spam** — the strongest signal.
- Send steady, low volume; avoid bursts and never buy lists.
- Keep SPF, DKIM, and DMARC aligned (records above), and leave DMARC at `p=none`
  until reports show both pass, then move to `p=quarantine`.
- Do not switch sender addresses between `admin@`, `no-reply@`, etc. Pick one.

To check authentication, open the received message in Gmail → **Show original**
and confirm `SPF: pass`, `DKIM: pass` with `d=gorouter.id`, and `DMARC: pass`.

## Known limitations

- **No Cloudflare Access on admin.** The zone is hosted at Sumopod, so Cloudflare
  Access cannot be attached. `admin.gorouter.biz.id` would need either a DNS move
  to Cloudflare or a CNAME plus a Pages custom domain and redirect, and it would
  still not be protected by Access. Admin protection today is email + password +
  2FA at the apex.
- **Sessions are per origin.** A console login never unlocks `gorouter.biz.id/admin`.
- **Sumopod Public URL is a WhatsApp link.** The app's Public URL field is a
  support WhatsApp group by design and cannot be changed from the dashboard; it
  does not affect the app URL or the custom domain. Ticket `#TKT-2772` is
  answered, nothing pending.
- **Site URL lives in the admin.** Settings → Umum → URL web (currently
  `https://console.gorouter.id`) drives the Google redirect and the webhook
  base; an empty value falls back to `http://localhost:3000`.
- **Google sign-in returns to the console.** `site_url` points there, so use
  email + password + 2FA for admin work.
