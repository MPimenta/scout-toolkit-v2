import { describe, expect, it } from 'vitest';
import { challengeCoverage, goalDivision, linkedGoalsByDivision } from '@/lib/challenges/coverage';

describe('challengeCoverage', () => {
  it('is complete when nothing is missing', () => {
    expect(challengeCoverage(['A', 'B', 'C'], new Set(['A', 'B', 'C', 'D']))).toEqual({ required: 3, covered: 3, missing: [], band: 'complete' });
  });

  it('is partial at half or more, naming what is missing', () => {
    expect(challengeCoverage(['A', 'B', 'C'], new Set(['A', 'B']))).toEqual({ required: 3, covered: 2, missing: ['C'], band: 'partial' });
    expect(challengeCoverage(['A', 'B'], new Set(['A'])).band).toBe('partial');
  });

  it('is low under half', () => {
    expect(challengeCoverage(['A', 'B', 'C', 'D'], new Set(['A'])).band).toBe('low');
    expect(challengeCoverage(['A', 'B', 'C'], new Set(['A'])).band).toBe('low');
  });

  it('treats a challenge with no required objectives as low', () => {
    expect(challengeCoverage([], new Set(['A']))).toEqual({ required: 0, covered: 0, missing: [], band: 'low' });
  });

  it('ignores repeated required codes', () => {
    expect(challengeCoverage(['A', 'A', 'B'], new Set(['A'])).required).toBe(2);
  });
});

describe('linkedGoalsByDivision', () => {
  it('counts Dirigentes with the Clã', () => {
    expect(goalDivision('leaders')).toBe('rovers');
    const byDivision = linkedGoalsByDivision([
      { code: '5F.1', age_group: 'leaders' },
      { code: '4C.2', age_group: 'rovers' },
      { code: '3S.1', age_group: 'scouts' },
    ]);
    expect([...(byDivision.get('rovers') ?? [])].sort()).toEqual(['4C.2', '5F.1']);
    expect([...(byDivision.get('scouts') ?? [])]).toEqual(['3S.1']);
  });
});
