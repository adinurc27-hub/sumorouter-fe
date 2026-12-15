// Keep the old console origin as a permanent redirect to the new domain.
const OLD_HOST = 'console.gorouter.biz.id'
const NEW_HOST = 'console.gorouter.id'

export async function onRequest(context) {
  const url = new URL(context.request.url)
  if (url.hostname === OLD_HOST) {
    url.protocol = 'https:'
    url.hostname = NEW_HOST
    url.port = ''
    return Response.redirect(url.toString(), 301)
  }
  return context.next()
}
