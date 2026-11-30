import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildProgramExcelWorkbook } from '@/lib/export/excel';
import { generateProgramPDFHTML } from '@/lib/export/pdf-html';
import { getExportLabels } from '@/lib/export/labels';
import type { ProgramForExport } from '@/lib/export/types';

const program: ProgramForExport = {
  id: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Acampamento de Primavera',
  date: '2026-04-12',
  start_time: '09:00:00',
  is_public: false,
  user_id: '550e8400-e29b-41d4-a716-446655440000',
  created_at: '2026-04-01T10:00:00.000Z',
  updated_at: '2026-04-01T10:00:00.000Z',
  user: { name: 'Chefe Ana' },
  entries: [
    {
      id: 'e1',
      position: 1,
      start_time: '09:00:00',
      end_time: '09:45:00',
      entry_type: 'activity',
      custom_title: null,
      custom_duration_minutes: null,
      activity: {
        id: 'a1',
        name: 'Jogo da Bandeira',
        description: 'Jogo de perseguição',
        materials: 'Bandeiras',
        approximate_duration_minutes: 45,
        group_sizes: ['medium'],
        effort_level: 'high',
        locations: ['outside'],
        format: 'Jogo',
        focus: 'Cooperação',
        secondaryFocus: null,
        educationalGoals: [{ code: 'F1', title: 'Cooperação' }],
        sdgs: [{ number: 4, name: 'Educação de qualidade' }],
        physicalRisk: { level: 'low_medium', risk: 'Quedas', mitigation: 'Terreno plano' },
      },
    },
    {
      id: 'e2',
      position: 2,
      start_time: '09:45:00',
      end_time: '10:00:00',
      entry_type: 'custom',
      custom_title: null,
      custom_duration_minutes: 15,
      activity: null,
    },
  ],
} as ProgramForExport;

const EXPECTED = {
  pt: { summary: 'Resumo', schedule: 'Cronograma', details: 'Detalhes das Atividades', date: '12/04/2026', group: 'Médio (7-15)', effort: 'Alto', place: 'Exterior', risk: 'Baixo a médio', sdg: 'ODS 4' },
  en: { summary: 'Summary', schedule: 'Schedule', details: 'Activity details', date: '12/04/2026', group: 'Medium (7-15)', effort: 'High', place: 'Outdoor', risk: 'Low to medium', sdg: 'SDG 4' },
  fr: { summary: 'Résumé', schedule: 'Planning', details: 'Détail des activités', date: '12/04/2026', group: 'Moyen (7-15)', effort: 'Élevé', place: 'Extérieur', risk: 'Faible à moyen', sdg: 'ODD 4' },
} as const;

describe.each(['pt', 'en', 'fr'] as const)('program exports in %s', (locale) => {
  const expected = EXPECTED[locale];

  it('names the Excel sheets and writes enums, dates and goals in the language', () => {
    const workbook = XLSX.read(buildProgramExcelWorkbook(program, locale).buffer, { type: 'buffer' });
    expect(workbook.SheetNames).toEqual([expected.summary, expected.schedule, expected.details]);

    const rows = XLSX.utils.sheet_to_json<string[]>(workbook.Sheets[expected.schedule]!, { header: 1 });
    const labels = getExportLabels(locale);
    expect(rows[0]).toContain(labels.endTime);
    const activityRow = rows[1]!.join(' | ');
    expect(activityRow).toContain(expected.group);
    expect(activityRow).toContain(expected.effort);
    expect(activityRow).toContain(expected.place);
    expect(activityRow).toContain(expected.sdg);
    expect(rows[2]!.join(' | ')).toContain(labels.customBlock);

    const summary = XLSX.utils.sheet_to_json<string[]>(workbook.Sheets[expected.summary]!, { header: 1 });
    expect(summary[0]![0]).toBe(labels.programSummary);
    expect(summary.find((row) => row[0] === labels.date)?.[1]).toBe(expected.date);
  });

  it('keeps catalogue and user text as stored', () => {
    const workbook = XLSX.read(buildProgramExcelWorkbook(program, locale).buffer, { type: 'buffer' });
    const details = XLSX.utils.sheet_to_json<string[]>(workbook.Sheets[expected.details]!, { header: 1 });
    const row = details[1]!.join(' | ');
    expect(row).toContain('Jogo da Bandeira');
    expect(row).toContain('Jogo de perseguição');
    expect(row).toContain('Educação de qualidade');
    expect(row).toContain(expected.risk);
    expect(row).toContain('Terreno plano');
  });

  it('writes the PDF page in the language, with its lang attribute, headings and enums', () => {
    const html = generateProgramPDFHTML(program, locale);
    const labels = getExportLabels(locale);
    expect(html).toContain(`lang="${{ pt: 'pt-PT', en: 'en-GB', fr: 'fr-FR' }[locale]}"`);
    expect(html).toContain(labels.scheduleTitle);
    expect(html).toContain(labels.programSummary);
    expect(html).toContain(labels.generalInfo);
    expect(html).toContain(expected.group);
    expect(html).toContain(expected.sdg);
    expect(html).toContain('Jogo da Bandeira');
    expect(html).toContain('Acampamento de Primavera');
  });
});

describe('export defaults', () => {
  it('stay Portuguese when no language is given, as the eAEP attachment needs', () => {
    expect(generateProgramPDFHTML(program)).toContain('Cronograma do Programa');
    const workbook = XLSX.read(buildProgramExcelWorkbook(program).buffer, { type: 'buffer' });
    expect(workbook.SheetNames[0]).toBe('Resumo');
  });

  it('keeps Excel sheet names within the 31 characters Excel allows', () => {
    for (const locale of ['pt', 'en', 'fr'] as const) {
      const labels = getExportLabels(locale);
      for (const name of [labels.summarySheet, labels.scheduleSheet, labels.detailsSheet]) {
        expect(name.length).toBeLessThanOrEqual(31);
      }
    }
  });
});
