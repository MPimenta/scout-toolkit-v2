import { cookies } from 'next/headers';
import { isFeatureEnabled } from '@/lib/features';
import { LOCALE_COOKIE, getMessages, resolveLocale, type Locale, type Messages } from './catalog';

/**
 * The language for this request on the server: the saved choice, or Portuguese when the
 * `english-locale` feature is off (whatever cookie the browser holds).
 */
export async function getServerLocale(): Promise<Locale> {
  if (!isFeatureEnabled('english-locale')) return 'pt';
  const cookieStore = await cookies();
  return resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value);
}

/** Messages for this request, for server components and page metadata. */
export async function getServerMessages(): Promise<Messages> {
  return getMessages(await getServerLocale());
}

/** The language for an API request, read from its own cookies (same rule as `getServerLocale`). */
export function getRequestLocale(request: { cookies: { get(name: string): { value: string } | undefined } }): Locale {
  if (!isFeatureEnabled('english-locale')) return 'pt';
  return resolveLocale(request.cookies.get(LOCALE_COOKIE)?.value);
}
