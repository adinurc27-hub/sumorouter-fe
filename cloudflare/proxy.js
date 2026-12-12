// Cloudflare Pages Functions: forwards /api/* and /v1/* to BACKEND_URL (a Pages
// environment variable), so the dashboard and its API share one origin.
// Bodies are streamed both ways, so chat completions (SSE) arrive as they are made.

/** @param {{ request: Request, env: { BACKEND_URL?: string } }} context */
export async function proxy({ request, env }) {
  const backend = (env.BACKEND_URL ?? '').trim().replace(/\/+$/, '')
  if (!backend) {
    return Response.json(
      { error: { message: 'BACKEND_URL is not set for this Pages project', type: 'config_error' } },
      { status: 502 },
    )
  }
  const url = new URL(request.url)
  const target = new URL(backend + url.pathname + url.search)

  const headers = new Headers(request.headers)
  headers.delete('host')
  // Tell the backend who the client is and which host they used.
  const ip = request.headers.get('cf-connecting-ip')
  if (ip) {
    headers.set('x-real-ip', ip)
    headers.set('x-forwarded-for', ip)
  }
  headers.set('x-forwarded-host', url.host)
  headers.set('x-forwarded-proto', url.protocol.replace(':', ''))

  return fetch(target, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    // Pass redirects (e.g. Google sign-in) on to the browser instead of following them here.
    redirect: 'manual',
  })
}
