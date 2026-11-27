import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') out[`${prefix}${key}`] = value;
    else Object.assign(out, flatten(value, `${prefix}${key}.`));
  }
  return out;
}

/** Text without `{placeholders}`, so variable names such as {programs} are not checked as words. */
const prose = (text: string) => text.replace(/\{\w+\}/g, '');

const english = flatten(en);
const french = flatten(fr);

/** Terms the glossary (docs/translation-glossary.md) forbids, per language, with the reason. */
const FORBIDDEN: Record<'en' | 'fr', Array<[RegExp, string]>> = {
  en: [
    [/\bprograms?\b/i, 'use "programme" (British English)'],
    [/\bExplorers?\b/, 'the 14-17 section is "Venturers"'],
    [/\b(organiz\w*|color\w*|center\w*|favorite\w*|behavior\w*)\b/i, 'British spelling'],
  ],
  fr: [
    [/\bRoutiers?\b/i, 'the 17-21 section is "Compagnons"'],
    [/\bChefs?\b/, 'adult volunteers are "responsables"'],
    [/\b(Explorateurs?|Aventuriers?)\b/i, 'the 14-17 section is "Pionniers"'],
    [/\bprogram(s)?\b/i, 'use "programme"'],
    [/'/, 'use the typographic apostrophe ’'],
    [/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})/iu,'address the reader with "vous"'],
  ],
};

describe('translation glossary', () => {
  it.each([
    ['en', english],
    ['fr', french],
  ] as const)('%s uses none of the forbidden terms', (locale, catalogue) => {
    const found = Object.entries(catalogue).flatMap(([key, value]) =>
      FORBIDDEN[locale].filter(([pattern]) => pattern.test(prose(value))).map(([, reason]) => `${key}: ${reason}`)
    );
    expect(found).toEqual([]);
  });

  it('names the divisions as the glossary says', () => {
    expect(english['enums.ageGroupShort.cub_scouts']).toBe('Cub Scouts');
    expect(english['enums.ageGroupShort.scouts']).toBe('Scouts');
    expect(english['enums.ageGroupShort.adventurers']).toBe('Venturers');
    expect(english['enums.ageGroupShort.rovers']).toBe('Rovers');
    expect(english['enums.ageGroupShort.leaders']).toBe('Leaders');
    expect(french['enums.ageGroupShort.cub_scouts']).toBe('Louveteaux');
    expect(french['enums.ageGroupShort.scouts']).toBe('Éclaireurs');
    expect(french['enums.ageGroupShort.adventurers']).toBe('Pionniers');
    expect(french['enums.ageGroupShort.rovers']).toBe('Compagnons');
    expect(french['enums.ageGroupShort.leaders']).toBe('Responsables');
  });

  it('keeps the long division labels in step with the short ones and the ages', () => {
    const ages = { cub_scouts: '6-10', scouts: '10-14', adventurers: '14-17', rovers: '17-21', leaders: '21+' } as const;
    for (const [group, range] of Object.entries(ages)) {
      expect(english[`enums.ageGroup.${group}`]).toBe(`${english[`enums.ageGroupShort.${group}`]} (${range})`);
      expect(french[`enums.ageGroup.${group}`]).toBe(`${french[`enums.ageGroupShort.${group}`]} (${range})`);
    }
  });

  it('translates the product name and keeps the platform names untranslated', () => {
    for (const catalogue of [english, french]) {
      expect(catalogue.productName).toBe(catalogue === english ? 'Activity Kit' : 'Kit d’activités');
      expect(catalogue['topBar.eaep']).toBe('eAEP');
      expect(catalogue['topBar.association']).toBe('Associação dos Escoteiros de Portugal');
    }
  });
});
