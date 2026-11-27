import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookieValue = vi.hoisted(() => ({ current: undefined as string | undefined }));
const featureOn = vi.hoisted(() => ({ current: true }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'kit-locale' && cookieValue.current ? { value: cookieValue.current } : undefined),
  }),
}));
vi.mock('@/lib/features', () => ({
  isFeatureEnabled: (flag: string) => flag === 'english-locale' && featureOn.current,
}));

import { getRequestLocale, getServerLocale, getServerMessages } from '@/lib/locale/server';

describe('server locale', () => {
  beforeEach(() => {
    cookieValue.current = undefined;
    featureOn.current = true;
  });

  it.each([
    ['pt', 'pt'],
    ['en', 'en'],
    ['fr', 'fr'],
  ])('uses the saved language %s when english-locale is on', async (saved, expected) => {
    cookieValue.current = saved;
    expect(await getServerLocale()).toBe(expected);
  });

  it('falls back to Portuguese without a cookie or with an unknown value', async () => {
    expect(await getServerLocale()).toBe('pt');
    cookieValue.current = 'de';
    expect(await getServerLocale()).toBe('pt');
  });

  it('is Portuguese whatever the cookie says when english-locale is off', async () => {
    featureOn.current = false;
    cookieValue.current = 'fr';
    expect(await getServerLocale()).toBe('pt');
  });

  it('returns the messages of the chosen language', async () => {
    cookieValue.current = 'en';
    expect((await getServerMessages()).meta.title).toBe('Kit de Atividades - Tools for Leaders');
    cookieValue.current = 'pt';
    expect((await getServerMessages()).meta.title).toBe('Kit de Atividades - Ferramentas para Dirigentes');
  });
});

describe('request locale', () => {
  const request = (value?: string) => ({
    cookies: { get: (name: string) => (name === 'kit-locale' && value ? { value } : undefined) },
  });

  beforeEach(() => {
    featureOn.current = true;
  });

  it('reads the language from the request cookie, Portuguese when missing or unknown', () => {
    expect(getRequestLocale(request('fr'))).toBe('fr');
    expect(getRequestLocale(request('en'))).toBe('en');
    expect(getRequestLocale(request())).toBe('pt');
    expect(getRequestLocale(request('de'))).toBe('pt');
  });

  it('is Portuguese when english-locale is off', () => {
    featureOn.current = false;
    expect(getRequestLocale(request('fr'))).toBe('pt');
  });
});
