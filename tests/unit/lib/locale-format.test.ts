import { describe, expect, it } from 'vitest';
import { LOCALES, LOCALE_OPTIONS } from '@/lib/locale/catalog';
import { formatDate, formatDateTime, formatNumber, intlLocale } from '@/lib/locale/format';

describe('locale options', () => {
  it('lists every language once, with its own name and a tag', () => {
    expect(LOCALES).toEqual(['pt', 'en', 'fr']);
    expect(LOCALE_OPTIONS.pt).toMatchObject({ name: 'Português', tag: 'pt' });
    expect(LOCALE_OPTIONS.en).toMatchObject({ name: 'English', tag: 'en' });
    expect(LOCALE_OPTIONS.fr).toMatchObject({ name: 'Français', tag: 'fr' });
  });
});

describe('intlLocale', () => {
  it('maps each language to its formatting locale and falls back to Portuguese', () => {
    expect(intlLocale('pt')).toBe('pt-PT');
    expect(intlLocale('en')).toBe('en-GB');
    expect(intlLocale('fr')).toBe('fr-FR');
    expect(intlLocale('de')).toBe('pt-PT');
    expect(intlLocale(undefined)).toBe('pt-PT');
  });
});

describe('formatDate', () => {
  const date = '2026-12-12T10:00:00';

  it('keeps the Portuguese format unchanged', () => {
    expect(formatDate(date, 'pt')).toBe('12/12/2026');
  });

  it('formats day first in English and French', () => {
    expect(formatDate(date, 'en')).toBe('12/12/2026');
    expect(formatDate(date, 'fr')).toBe('12/12/2026');
  });

  it('writes the month name in each language', () => {
    const long: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    expect(formatDate(date, 'pt', long)).toBe('12 de dezembro de 2026');
    expect(formatDate(date, 'en', long)).toBe('12 December 2026');
    expect(formatDate(date, 'fr', long)).toBe('12 décembre 2026');
  });

  it('returns an empty string for an invalid date', () => {
    expect(formatDate('not a date', 'pt')).toBe('');
  });
});

describe('formatDateTime', () => {
  it('includes the weekday and time in the language', () => {
    const value = new Date(2026, 10, 14, 9, 30);
    expect(formatDateTime(value, 'pt')).toMatch(/sábado/);
    expect(formatDateTime(value, 'en')).toMatch(/Saturday/);
    expect(formatDateTime(value, 'fr')).toMatch(/samedi/);
    expect(formatDateTime(value, 'fr')).toMatch(/09:30/);
  });
});

describe('formatNumber', () => {
  it('uses the decimal separator of the language', () => {
    const one = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
    expect(formatNumber(4.5, 'pt', one)).toBe('4,5');
    expect(formatNumber(4.5, 'en', one)).toBe('4.5');
    expect(formatNumber(4.5, 'fr', one)).toBe('4,5');
  });
});
