import { describe, expect, it } from 'vitest';
import { changeSetSchema, orderChangeSets, validateChange, type Reference } from '@/lib/catalogue/change-set';

const ref: Reference = {
  goals: new Map([
    ['1A.1', new Set(['cub_scouts'])],
    ['3S.2', new Set(['scouts', 'adventurers'])],
    ['5F.1', new Set(['rovers'])],
  ]),
  challenges: new Map([
    ['EVAS-A', 'cub_scouts'],
    ['VAL-K', 'rovers'],
  ]),
};

describe('changeSetSchema', () => {
  it('accepts a dated set with a change', () => {
    const parsed = changeSetSchema.safeParse({
      version: 1,
      id: '2026-12-19-divisions',
      description: 'Divisões revistas',
      changes: [{ external_id: 'ATV-0042', age_groups: ['scouts', 'leaders'] }],
    });
    expect(parsed.success).toBe(true);
  });

  it('accepts an image path, an https image or null, and rejects other image values', () => {
    const withImage = (image_url: unknown) =>
      changeSetSchema.safeParse({ version: 1, id: '2026-12-20-images', description: 'x', changes: [{ external_id: 'ATV-0001', image_url }] }).success;
    expect(withImage(null)).toBe(true);
    expect(withImage('/media/activity-images/a.webp')).toBe(true);
    expect(withImage('https://example.org/a.png')).toBe(true);
    expect(withImage('http://example.org/a.png')).toBe(false);
    expect(withImage('//example.org/a.png')).toBe(false);
    expect(withImage('javascript:alert(1)')).toBe(false);
  });

  it('accepts new texts for an activity and rejects empty or oversized ones', () => {
    const withTexts = (texts: unknown) =>
      changeSetSchema.safeParse({ version: 1, id: '2026-12-21-texts', description: 'x', changes: [{ external_id: 'ATV-0001', texts }] }).success;
    expect(withTexts({ description: 'Resumo', instructions: 'Preparação\n...', materials: 'Bola' })).toBe(true);
    expect(withTexts({ instructions: null })).toBe(true);
    expect(withTexts({ description: '' })).toBe(false);
    expect(withTexts({ materials: null })).toBe(false);
    expect(withTexts({ instructions: 'x'.repeat(12001) })).toBe(false);
  });

  it('rejects a malformed id, an empty set and an unknown division', () => {
    expect(changeSetSchema.safeParse({ version: 1, id: 'divisions', description: 'x', changes: [{ external_id: 'ATV-0001' }] }).success).toBe(false);
    expect(changeSetSchema.safeParse({ version: 1, id: '2026-12-19-x', description: 'x', changes: [] }).success).toBe(false);
    expect(
      changeSetSchema.safeParse({ version: 1, id: '2026-12-19-x', description: 'x', changes: [{ external_id: 'ATV-0001', age_groups: ['pioneiros'] }] })
        .success,
    ).toBe(false);
  });
});

describe('doubts', () => {
  it('accepts a set made only of doubts for the review queue', () => {
    const parsed = changeSetSchema.safeParse({
      version: 1,
      id: '2026-12-19-doubts',
      description: 'Dúvidas',
      doubts: [{ external_id: 'ATV-0042', dimension: 'risks', target: 'physical_risk', question: 'Manter a atividade?' }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.changes).toEqual([]);
  });

  it('rejects an unknown dimension', () => {
    expect(
      changeSetSchema.safeParse({
        version: 1,
        id: '2026-12-19-doubts',
        description: 'x',
        doubts: [{ external_id: 'ATV-0042', dimension: 'divisions', target: 'scouts', question: '?' }],
      }).success,
    ).toBe(false);
  });
});

describe('validateChange', () => {
  it('passes objectives and desafios that fit the divisions', () => {
    expect(
      validateChange(
        { external_id: 'ATV-0001', objectives: [{ age_group: 'scouts', code: '3S.2' }], challenges: ['EVAS-A'] },
        ['cub_scouts', 'scouts'],
        ref,
      ),
    ).toEqual([]);
  });

  it('uses the divisions in the change over the current ones', () => {
    const change = { external_id: 'ATV-0001', age_groups: ['rovers' as const], objectives: [{ age_group: 'rovers' as const, code: '5F.1' }] };
    expect(validateChange(change, ['cub_scouts'], ref)).toEqual([]);
  });

  it('flags unknown codes, wrong divisions and repeats', () => {
    const errors = validateChange(
      {
        external_id: 'ATV-0001',
        objectives: [
          { age_group: 'scouts', code: '9Z.9' },
          { age_group: 'cub_scouts', code: '3S.2' },
          { age_group: 'adventurers', code: '3S.2' },
          { age_group: 'scouts', code: '3S.2' },
          { age_group: 'scouts', code: '3S.2' },
        ],
        challenges: ['XX-Z', 'VAL-K'],
      },
      ['cub_scouts', 'scouts'],
      ref,
    );
    expect(errors).toEqual(
      expect.arrayContaining([
        'objetivo desconhecido 9Z.9',
        '3S.2 não é objetivo de cub_scouts',
        '3S.2 para adventurers, divisão que a atividade não tem',
        'objetivo repetido scouts:3S.2',
        'desafio desconhecido XX-Z',
        'desafio VAL-K é de rovers, divisão que a atividade não tem',
      ]),
    );
  });

  it('allows no objectives or desafios for Dirigentes, even through the Clã', () => {
    const errors = validateChange(
      { external_id: 'ATV-0001', objectives: [{ age_group: 'leaders', code: '5F.1' }], challenges: ['VAL-K'] },
      ['leaders'],
      ref,
    );
    expect(errors).toEqual(['5F.1: leaders não tem objetivos', 'desafio VAL-K é de rovers, divisão que a atividade não tem']);
  });
});

describe('orderChangeSets', () => {
  it('sorts by file name', () => {
    expect(orderChangeSets([{ file: '2026-12-20-b.json' }, { file: '2026-12-19-a.json' }]).map((s) => s.file)).toEqual([
      '2026-12-19-a.json',
      '2026-12-20-b.json',
    ]);
  });
});

describe('desafio links with match type and note', () => {
  const base = { version: 1, id: '2026-12-20-desafio-notes', description: 'Notas' };

  it('accepts bare codes and links with a type and a note in one list', () => {
    const parsed = changeSetSchema.safeParse({
      ...base,
      changes: [{ external_id: 'ATV-0042', challenges: ['EVAS-A', { code: 'VAL-K', match_type: 'part', note: 'Treina o registo de animais.' }, { code: 'VAL-K', match_type: 'objectives', note: 'Partilham objetivos.' }] }],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects an unknown match type and an empty or long note', () => {
    for (const link of [
      { code: 'VAL-K', match_type: 'most', note: 'x' },
      { code: 'VAL-K', match_type: 'part', note: '' },
      { code: 'VAL-K', match_type: 'part', note: 'a'.repeat(401) },
    ]) {
      expect(changeSetSchema.safeParse({ ...base, changes: [{ external_id: 'ATV-0042', challenges: [link] }] }).success).toBe(false);
    }
  });

  it('validates the code of an object link and flags a desafio listed twice', () => {
    const errors = validateChange(
      { external_id: 'ATV-0042', challenges: ['EVAS-A', { code: 'EVAS-A', match_type: 'session', note: 'Uma sessão.' }, { code: 'VAL-K', match_type: 'part', note: 'x' }] },
      ['cub_scouts'],
      ref,
    );
    expect(errors).toEqual(['desafio repetido EVAS-A', 'desafio VAL-K é de rovers, divisão que a atividade não tem']);
  });
});
