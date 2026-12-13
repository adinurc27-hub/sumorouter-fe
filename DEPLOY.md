# GoRouter console (fork)

Fork of `ariaseta/sumorouter-fe` used for `console.gorouter.biz.id`. The public
model catalog follows the landing page (`www.gorouter.biz.id/models`): same
orange accent, filter card, provider logos, and table layout.

The admin console is **not** part of this repository. Admin stays at
`https://gorouter.biz.id/admin`.

Day-two operations — deploy, rollback, backup inventory, upstream sync, incident
triage — live in [`RUNBOOK.md`](./RUNBOOK.md).

## What changed

- Landing palette and Inter font (`src/index.css`, `index.html`).
- Light theme is the default (`src/lib/theme.ts`).
- `src/pages/Models.tsx`: landing-style filter card and table, provider logos,
  precise per-1M prices (off-peak and long-context lines kept).
- `src/components/ProviderLogo.tsx`, `src/lib/providerLogo.ts`,
  `src/data/providerLogos.json`, `public/logos/*`.
- `TieredPrice` gained an optional `showPerM` prop (default unchanged).

## Cloudflare Pages

1. Create a Pages project named `gorouter-console` and connect
   `adinurc27-hub/sumorouter-fe`.
2. Build command: `npm run build`; output directory: `dist`.
3. Variables and Secrets (Production **and** Preview):
   - `BACKEND_URL=https://gorouter.biz.id`
4. First deploy lands on `https://gorouter-console.pages.dev`.

`functions/api/[[path]].js` and `functions/v1/[[path]].js` proxy `/api` and
`/v1` at runtime, so no build-time proxy is needed on Cloudflare.

## Custom domain

`console.gorouter.biz.id` needs a DNS record at the domain's nameservers
(`ns1.sumopod.com` / `ns2.sumopod.com`), not Cloudflare:

```
console  CNAME  gorouter-console.pages.dev
```

Then add `console.gorouter.biz.id` under the Pages project's Custom domains.

## Backend settings (blocked on Sumopod)

Until these point at the new host, Google sign-in, email verification/reset
links, and payment returns still go to `gorouter.biz.id`:

- `PUBLIC_URL=https://console.gorouter.biz.id`
- `CORS_ORIGIN` includes both apex and console during the transition
- Google OAuth redirect and payment return URLs
- Turnstile allowed domains include `console.gorouter.biz.id`

Email + password login, API keys, usage, billing views, and the playground work
through the proxy without those changes.

## Rollback

Keep `gorouter.biz.id` deployed and revert `PUBLIC_URL` to it if anything in the
auth or payment flow breaks. The console can stay up as a catalog preview.

## Hardening

- `public/_headers` sends `X-Robots-Tag: noindex, nofollow` for the whole
  dashboard and adds HSTS, frame protection and a CSP that allows the Google
  font files, Shiki inline styles and same-origin API calls.
- `index.html` also carries `<meta name="robots" content="noindex, nofollow">`
  as a fallback.
- `public/robots.txt` allows crawling so the noindex header is seen; do not
  switch it to `Disallow`, which can leave URLs indexed without content.
- The marketing/SEO surface stays on `www.gorouter.biz.id`.

## Payment return

The gateway sends customers back to the console after a top-up. Two layers:

1. Sumopod Managed Payment -> GoRuter project -> Settings -> Redirect URLs:
   - Success: `https://console.gorouter.biz.id/billing?status=success`
   - Cancel: `https://console.gorouter.biz.id/billing?status=cancel`
2. If the backend returns to `/quickstart` instead, Quick Start stores the
   pending order in `localStorage` before opening the gateway, polls
   `/api/billing/topups`, then redirects to Billing with the success banner.

The tokoAI Managed Payment project is unrelated to GoRouter; its redirect URLs
must stay untouched.

## Accounts and operations

- Sumopod **Domains** and **Apps (Services)**: `adinurc27@gmail.com`.
- Sumopod **Managed Payment**: `cahyonuradi22@gmail.com`, project **GoRuter**.
  Do not change the unrelated **tokoAI** project.
- Cloudflare (Pages, custom domains, headers, Worker cleanup): project
  `gorouter-console`.
- Cloudflare Pages environment variables (Production **and** Preview):
  `BACKEND_URL=https://gorouter.biz.id`.
- The failed Worker named `gorouter-console` was deleted; only the Pages
  project remains.
- Sumopod payment webhook points at
  `https://gorouter.biz.id/api/webhooks/sumopod/live` (apex, direct to the
  backend). The GoRouter admin may display the console URL; both reach the same
  backend and payments credit normally.
- Site URL lives in the GoRouter admin under **Settings → Umum → URL web**
  (currently `https://console.gorouter.biz.id`). It drives the Google redirect and
  the webhook base; leaving it empty falls back to `http://localhost:3000`.
- Sumopod's app **Public URL** field is a WhatsApp group link by design and cannot
  be changed from the dashboard. It is unrelated to the app URL and custom domain
  (ticket `#TKT-2772` confirmed this; no action pending).

## Transactional email

Email runs on the Sumopod **Email SMTP** service (`smtp.sumopod.com`, port 465,
SSL) and is configured inside the GoRouter admin, not in the Sumopod app
environment.

1. Sumopod → **Email SMTP → Custom Domain**: add `gorouter.biz.id` and put the
   listed records on the domain's DNS page — TXT `trx_ke._domainkey` (DKIM), TXT
   `@` with `v=spf1 mx include:spf.kirim.email ~all`, TXT `@` with
   `sumo-verification=…`, plus an optional TXT `_dmarc`
   (`v=DMARC1; p=none; rua=mailto:…`). Click **Verify DNS settings**.
2. Sumopod → **Email SMTP → Credentials**: create an SMTP credential. The password
   is shown once; keep it in the password manager.
3. Apex admin → **Settings → Email**: enable, provider **SMTP**, sender
   `admin@gorouter.biz.id`, name `GoRouter`, host `smtp.sumopod.com`, port `465`,
   security `SSL/TLS`, and the credential username/password. Save.
4. Press **Kirim uji coba** to send a test, then check the password reset flow.

The account includes 1,000 email credits. Signup confirmation, password reset, and
billing templates are edited in the same panel. Recovery and rotation steps live
in [`RUNBOOK.md`](./RUNBOOK.md).

## Admin login

The customer console does not include the admin console. Admins use the apex
app instead:

1. Open `https://gorouter.biz.id/admin`.
2. Sign in with email + password and complete 2FA.
3. The console shows an **Admin console** item for accounts with `is_admin`
   (user menu), which opens the apex admin in a new tab.

Verified end to end on 2026-12-13 with an `is_admin` account: apex login with
email + password + 2FA reaches `/admin`. Sessions are per origin, so a console
login never unlocks the apex admin by itself.

Do not use Google sign-in on the console as an admin: the OAuth return goes to
the console, which has no admin routes. Google sign-in on the apex now also
returns to the console because `site_url` points there. Email + password on the
apex remains the reliable admin path.
