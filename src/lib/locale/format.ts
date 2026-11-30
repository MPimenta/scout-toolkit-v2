import { LOCALE_OPTIONS, resolveLocale, type Locale } from './catalog';

/**
 * Dates, numbers and times as the active language writes them. `Intl` does the work with the
 * locale of each language (`pt-PT`, `en-GB`, `fr-FR`), so Portuguese output stays what it was.
 */

/** The `Intl` locale for a language. */
export function intlLocale(locale?: string | null): string {
  return LOCALE_OPTIONS[resolveLocale(locale)].intl;
}

const NUMERIC_DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

function toDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A numeric date, day first in all three languages (for example 12/12/2026). Empty for an invalid date. */
export function formatDate(
  value: string | number | Date,
  locale?: Locale | string | null,
  options: Intl.DateTimeFormatOptions = NUMERIC_DATE
): string {
  const date = toDate(value);
  return date ? date.toLocaleDateString(intlLocale(locale), options) : '';
}

/** A date with its time, for example "sábado, 14/11/2026, 09:30". Empty for an invalid date. */
export function formatDateTime(
  value: string | number | Date,
  locale?: Locale | string | null,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }
): string {
  const date = toDate(value);
  return date ? date.toLocaleString(intlLocale(locale), options) : '';
}

/** A number with the decimal and thousands separators of the language. */
export function formatNumber(
  value: number,
  locale?: Locale | string | null,
  options: Intl.NumberFormatOptions = {}
): string {
  return value.toLocaleString(intlLocale(locale), options);
}
