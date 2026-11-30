import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isForeignOriginRequest } from '@/lib/security/origin';

function req(method: string, path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`https://kit.example.pt${path}`, { method, headers });
}

describe('isForeignOriginRequest', () => {
  it('refuses a state-changing API request whose Origin is another site', () => {
    expect(isForeignOriginRequest(req('POST', '/api/programs', { origin: 'https://evil.example', host: 'kit.example.pt' }))).toBe(true);
    expect(isForeignOriginRequest(req('DELETE', '/api/programs/1', { origin: 'https://kit.example.pt.evil.example', host: 'kit.example.pt' }))).toBe(true);
    expect(isForeignOriginRequest(req('PATCH', '/api/admin/users/1', { origin: 'null', host: 'kit.example.pt' }))).toBe(true);
    expect(isForeignOriginRequest(req('POST', '/api/programs', { origin: 'not a url', host: 'kit.example.pt' }))).toBe(true);
  });

  it('lets the same site through, including behind a proxy', () => {
    expect(isForeignOriginRequest(req('POST', '/api/programs', { origin: 'https://kit.example.pt', host: 'kit.example.pt' }))).toBe(false);
    expect(isForeignOriginRequest(req('POST', '/api/programs', { origin: 'https://kit.example.pt', host: 'internal:8080', 'x-forwarded-host': 'kit.example.pt' }))).toBe(false);
  });

  it('does not touch reads, requests without an Origin, or Auth.js', () => {
    expect(isForeignOriginRequest(req('GET', '/api/programs', { origin: 'https://evil.example' }))).toBe(false);
    expect(isForeignOriginRequest(req('POST', '/api/programs'))).toBe(false);
    expect(isForeignOriginRequest(req('POST', '/api/auth/callback/orgo', { origin: 'https://evil.example' }))).toBe(false);
    expect(isForeignOriginRequest(req('POST', '/some-page', { origin: 'https://evil.example' }))).toBe(false);
  });
});
