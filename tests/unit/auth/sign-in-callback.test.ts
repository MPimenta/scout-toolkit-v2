import { beforeEach, describe, expect, it, vi } from 'vitest';

const promoteAdminEmail = vi.fn(async () => 'admin');

vi.mock('@/lib/db/server', () => ({ db: {} }));
vi.mock('@auth/drizzle-adapter', () => ({ DrizzleAdapter: () => ({}) }));
vi.mock('next-auth', () => ({ default: () => ({ handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn() }) }));
vi.mock('@/lib/auth/roles', () => ({ loadUserRole: vi.fn(), promoteAdminEmail: (...args: unknown[]) => promoteAdminEmail(...(args as [])) }));
vi.mock('@/lib/usage/link-on-sign-in', () => ({ linkVisitorOnSignIn: vi.fn() }));

async function signIn(profile: Record<string, unknown> | undefined, overrides: { provider?: string; email?: string | null } = {}) {
  const { authConfig } = await import('@/lib/auth/config');
  const callback = authConfig.callbacks!.signIn!;
  return callback({
    user: { id: 'u1', email: overrides.email === undefined ? 'chefe@escoteiros.pt' : overrides.email },
    account: { provider: overrides.provider ?? 'orgo', type: 'oauth', providerAccountId: 'x' },
    profile,
  } as never);
}

describe('sign-in callback', () => {
  beforeEach(() => {
    promoteAdminEmail.mockClear();
  });

  it('applies the admin email list when Orgo does not say the email is unverified', async () => {
    expect(await signIn({ email_verified: true })).toBe(true);
    expect(await signIn({})).toBe(true);
    expect(promoteAdminEmail).toHaveBeenCalledTimes(2);
  });

  it('does not promote an email that Orgo says is unverified, but still signs the user in', async () => {
    expect(await signIn({ email_verified: false })).toBe(true);
    expect(promoteAdminEmail).not.toHaveBeenCalled();
  });

  it('refuses another provider and a profile without an email', async () => {
    expect(await signIn({}, { provider: 'github' })).toBe(false);
    expect(await signIn({}, { email: null })).toBe(false);
    expect(promoteAdminEmail).not.toHaveBeenCalled();
  });
});
