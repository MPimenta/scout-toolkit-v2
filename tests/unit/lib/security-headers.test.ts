import { afterEach, describe, expect, it, vi } from 'vitest';

async function headersFor(env: 'production' | 'development') {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', env);
  const config = (await import('../../../next.config')).default as { headers: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>> };
  const [rule] = await config.headers();
  return Object.fromEntries(rule!.headers.map((header) => [header.key, header.value]));
}

describe('security headers (next.config)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('production: HSTS, an enforced frame policy, and a report-only page policy without unsafe-eval', async () => {
    const headers = await headersFor('production');
    expect(headers['Strict-Transport-Security']).toContain('max-age=31536000');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headers['Content-Security-Policy-Report-Only']).not.toContain('unsafe-eval');
    expect(headers['Content-Security-Policy-Report-Only']).toContain("worker-src 'self'");
    expect(headers['Content-Security-Policy-Report-Only']).toContain("manifest-src 'self'");
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
  });

  it('development: no HSTS, and the dev server may use eval', async () => {
    const headers = await headersFor('development');
    expect(headers['Strict-Transport-Security']).toBeUndefined();
    expect(headers['Content-Security-Policy-Report-Only']).toContain('unsafe-eval');
  });
});
