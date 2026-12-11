/**
 * Behind Coolify's Traefik, `req.url` carries the container's internal origin
 * (http://localhost:3000). Any absolute redirect must be built from APP_URL, or
 * from the forwarded headers, or the browser lands on the wrong host.
 */
export function publicOrigin(req: Request): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, '');
  if (configured) return configured;

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') ?? (process.env.NODE_ENV === 'production' ? 'https' : 'http');
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}
