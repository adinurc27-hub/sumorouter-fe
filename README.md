# sumorouter-fe

The customer dashboard for **SumoRouter**, an OpenAI-compatible AI gateway.
This repository holds only the end-user side of the console; the admin console
is not part of it.

## What's inside

| Area | Pages |
| --- | --- |
| Sign-in | Login, register, Google OAuth callback, email verification, password reset, invites, 2FA |
| Overview | Quick start, integrations (Claude Code, Cursor, Cline, n8n, …), usage & request logs, free quota, packages |
| Build | API docs, playground (streaming chat, attachments, history), API keys, model catalog |
| Account | Billing & top-ups, profile & security, affiliate program, support tickets |

Bilingual UI (Bahasa Indonesia / English), light & dark themes.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · [Kumo](https://github.com/cloudflare/kumo) UI ·
TanStack Query · React Router · ECharts

## Getting started

Requirements: Node.js 22+ and a running SumoRouter backend.

```bash
npm install
API_URL=http://localhost:8080 npm run dev
```

`vite dev` proxies `/api` and `/v1` to `API_URL` (default `http://localhost:8080`).

```bash
npm run build   # type-check + production build into dist/
npm run lint    # oxlint
```

## Deploying

The `Dockerfile` builds the app and serves it with nginx, which also proxies the
backend:

```bash
docker build -t sumorouter-fe .
docker run -p 8080:80 -e BACKEND_UPSTREAM=your-backend:8080 sumorouter-fe
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `BACKEND_UPSTREAM` | `backend:8080` | Where nginx forwards `/api/` and `/v1/` |
| `TRUSTED_PROXIES` | _(unset)_ | Proxies whose `X-Forwarded-For` is trusted (see `real-ip.sh`) |

Branding (site name, logo, favicon, Open Graph tags) comes from the backend at
runtime through `/api/branding/head`, so the same build can serve any brand.

## Project layout

```
src/
  pages/        one file per route (playground/ is the chat playground)
  components/   shared UI pieces
  lib/          API client, auth, formatting, theme, payments
  i18n/         id.ts (source of keys) and en.ts
```

## Contributing

Issues and pull requests are welcome. Please run `npm run build` and
`npm run lint` before opening a PR, and add every new UI string to both
`src/i18n/id.ts` and `src/i18n/en.ts`.

## License

[MIT](LICENSE)
