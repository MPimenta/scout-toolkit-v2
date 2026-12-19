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
