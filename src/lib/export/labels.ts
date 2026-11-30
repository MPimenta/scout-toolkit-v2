import { getMessages, interpolate, type Locale } from '@/lib/locale/catalog';
import { formatDate } from '@/lib/locale/format';

/** Export labels for a language: sheet names, column titles and document headings. */
export function getExportLabels(locale: Locale = 'pt') {
  const messages = getMessages(locale);
  return {
    ...messages.exportDoc,
    riskLevels: messages.activityDetail.level as Record<string, string>,
  };
}

export type ExportLabels = ReturnType<typeof getExportLabels>;

/** The Portuguese labels, for code and tests that do not pick a language. */
export const exportLabels = getExportLabels('pt');

export function translateGroupSize(value: string | null | undefined, locale: Locale = 'pt'): string {
  if (!value) return '';
  return (getMessages(locale).enums.groupSize as Record<string, string>)[value] ?? value;
}

/** Joins several translated values into one readable cell, e.g. "Interior, Exterior". */
export function translateList(
  values: readonly string[] | null | undefined,
  translate: (value: string) => string
): string {
  return (values ?? []).map((value) => translate(value)).filter(Boolean).join(', ');
}

export function translateEffortLevel(value: string | null | undefined, locale: Locale = 'pt'): string {
  if (!value) return '';
  return (getMessages(locale).enums.effort as Record<string, string>)[value] ?? value;
}

export function translateLocation(value: string | null | undefined, locale: Locale = 'pt'): string {
  if (!value) return '';
  return (getMessages(locale).enums.location as Record<string, string>)[value] ?? value;
}

export function formatExportDate(value: string | Date | null | undefined, locale: Locale = 'pt'): string {
  const notSpecified = getExportLabels(locale).notSpecified;
  if (!value) return notSpecified;
  return formatDate(value, locale) || notSpecified;
}

export function formatGoalLabel(goal: { code?: string | null; title: string }): string {
  return goal.code ? `${goal.code} ${goal.title}` : goal.title;
}

export function formatSdgLabel(sdg: { number: number; name: string }, locale: Locale = 'pt'): string {
  return interpolate(getExportLabels(locale).sdgLabel, { number: sdg.number, name: sdg.name });
}

export function formatGoalsList(goals: Array<{ code?: string | null; title: string }>, locale: Locale = 'pt'): string {
  if (goals.length === 0) return getExportLabels(locale).none;
  return goals.map(formatGoalLabel).join('; ');
}

export function formatSdgsList(sdgs: Array<{ number: number; name: string }>, locale: Locale = 'pt'): string {
  if (sdgs.length === 0) return getExportLabels(locale).none;
  return sdgs.map((sdg) => formatSdgLabel(sdg, locale)).join('; ');
}

export function buildExportFilename(programName: string, extension: 'xlsx' | 'pdf'): string {
  const safeName = programName.replace(/[^a-zA-Z0-9À-ÿ]/g, '_');
  const date = new Date().toISOString().split('T')[0];
  return `programa_${safeName}_${date}.${extension}`;
}
