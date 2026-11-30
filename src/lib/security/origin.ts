import type { NextRequest } from 'next/server';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF defence in depth on top of SameSite cookies: a browser always sends Origin on a cross-site
 * state-changing request, so one whose Origin is not this site is refused. Requests without an
 * Origin (scripts, server-to-server, the test client) are not browsers acting on a user's behalf and pass.
 * Auth.js has its own CSRF token and callback checks, so /api/auth is left to it.
 */
export function isForeignOriginRequest(request: Pick<NextRequest, 'method' | 'headers' | 'nextUrl'>): boolean {
  if (!MUTATING.has(request.method)) return false;
  const pathname = request.nextUrl.pathname;
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/auth/')) return false;

  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return origin === 'null';

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return true;
  }
  // Behind the App Service front end the public host comes in X-Forwarded-Host.
  const hosts = [request.headers.get('x-forwarded-host'), request.headers.get('host'), request.nextUrl.host]
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => value.split(',').map((part) => part.trim()));
  return !hosts.includes(originHost);
}
