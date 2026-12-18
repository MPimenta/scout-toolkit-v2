import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import pt from '@/messages/pt.json';

export const LOCALE_COOKIE = 'kit-locale';
export const LOCALES = ['pt', 'en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * The languages of the interface, in the order the language menu lists them.
 * `name` is written in the language itself, `tag` goes on `<html lang>` and on the menu
 * item, `intl` is the locale used to format dates and numbers.
 */
export const LOCALE_OPTIONS: Record<Locale, { name: string; tag: string; intl: string }> = {
  pt: { name: 'Português', tag: 'pt', intl: 'pt-PT' },
  en: { name: 'English', tag: 'en', intl: 'en-GB' },
  fr: { name: 'Français', tag: 'fr', intl: 'fr-FR' },
};

export type Messages = typeof pt;

const catalogs: Record<Locale, Messages> = { pt, en, fr };

export function isLocale(value: string | undefined | null): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(value?: string | null): Locale {
  return isLocale(value) ? value : 'pt';
}

export function getMessages(locale?: string | null): Messages {
  return catalogs[resolveLocale(locale)];
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}

export function getByPath(
  messages: Messages,
  path: string,
  vars?: Record<string, string | number>
): string {
  const parts = path.split('.');
  let current: unknown = messages;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === 'string' ? interpolate(current, vars) : path;
}

export type Translate = (path: string, vars?: Record<string, string | number>) => string;
