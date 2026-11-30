import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { featureGate } from '@/lib/feature-gate';
import { isForeignOriginRequest } from '@/lib/security/origin';

/**
 * Hides switched-off features (src/lib/features.ts): their pages show the 404 page
 * and their APIs answer 404. `/` → `/home` is handled by src/app/page.tsx.
 * It also refuses cross-site state-changing API requests (src/lib/security/origin.ts).
 */
export function middleware(request: NextRequest) {
  // A state-changing API call that a browser sends from another site is refused before anything runs.
  if (isForeignOriginRequest(request)) {
    return NextResponse.json(
      { error: { code: 'AUTHORIZATION_ERROR', message: 'Pedido de origem não permitida' } },
      { status: 403 }
    );
  }
  return featureGate(request) ?? NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
};
