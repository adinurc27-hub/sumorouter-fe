# GoRouter console (fork)

Fork of `ariaseta/sumorouter-fe` used for `console.gorouter.biz.id`. The public
model catalog follows the landing page (`www.gorouter.biz.id/models`): same
orange accent, filter card, provider logos, and table layout.

The admin console is **not** part of this repository. Admin stays at
`https://gorouter.biz.id/admin`.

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
