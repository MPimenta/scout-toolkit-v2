import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import pt from '@/messages/pt.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') out[`${prefix}${key}`] = value;
    else Object.assign(out, flatten(value, `${prefix}${key}.`));
  }
  return out;
}

const catalogues = { pt: flatten(pt), en: flatten(en), fr: flatten(fr) } as const;

/**
 * Keys whose text is the same in every language on purpose: the product name, names, symbols,
 * units and borrowed words. Anything else that is the same as the Portuguese is probably an
 * untranslated string.
 */
const SAME_AS_PORTUGUESE_ALLOWED = new Set([
  'productName',
  'stats.tabRanking',
  'exportDoc.none',
  'common.minutes',
  'topBar.eaep',
  'topBar.association',
  'nav.menu',
  'filters.durationUpTo',
  'filters.durationFrom',
  'filters.durationRange',
  'programs.cbTotal',
  'ratings.reactionHaha',
  'ratings.reactionWow',
  // Website names (proper names) on the sources page.
  'sources.sites.gutenberg.name',
  'sources.sites.boyscouttrail.name',
  'sources.sites.scoutnetBp.name',
  'sources.sites.ysafe.name',
  'sources.sites.liberatingStructures.name',
  'sources.sites.woodcraft.name',
  'sources.sites.dropIn.name',
  'sources.sites.wackyscouter.name',
  'sources.sites.play14.name',
  'sources.sites.bookdome.name',
]);

/** Keys where French and English share the same word (cognates, names, symbols). */
const SAME_IN_ENGLISH_AND_FRENCH_ALLOWED = new Set([
  ...SAME_AS_PORTUGUESE_ALLOWED,
  'suggest.fDescription',
  'suggest.fInstructions',
  'suggest.fFormat',
  'stats.colCatalogue',
  'admin.filterFormat',
  'admin.tabFormats',
  'admin.missingFormat',
  'admin.missingImage',
  'stats.colCode',
  'stats.colPrograms',
  'stats.colProgramsCount',
  'stats.colType',
  'stats.filterFormat',
  'stats.lensCatalogue',
  'stats.lensPrograms',
  'activityDetail.source',
  'activityEditor.format',
  'activityEditor.stepInstructions',
  'activityEditor.fDescription',
  'activityEditor.fEffort',
  'activityEditor.fSection',
  'activityEditor.instructionsLabel',
  'activityEditor.fSource',
  'nav.programs',
  'home.programsTitle',
  'home.collabTitle',
  'usageAnalytics.back',
  'usageAnalytics.conversion',
  'about.mission',
  'about.vision',
  'activities.actions',
  'activities.csvFormat',
  'activities.colEffort',
  'filters.durationMinField',
  'filters.durationMaxField',
  'filters.typeFormat',
  'programs.title',
  'programs.format',
  'programs.public',
  'programs.colActions',
  'programs.description',
  'programs.factDate',
  'programs.cbMinutes',
  'orgo.tabParticipants',
  'admin.taxonomies',
  'admin.groupCatalogue',
  'admin.suggestions',
  'admin.reportPath',
  'admin.reportContact',
  'admin.fCode',
  'report.kindIncident',
  'report.message',
  'exportDoc.date',
  'exportDoc.description',
  'exportDoc.format',
  'exportDoc.instructions',
  'exportDoc.position',
  'exportDoc.source',
  'exportDoc.type',
]);

describe('message catalogues', () => {
  const ptKeys = Object.keys(catalogues.pt).sort();

  it.each(['en', 'fr'] as const)('%s has exactly the keys of the Portuguese catalogue', (locale) => {
    const keys = Object.keys(catalogues[locale]).sort();
    expect(keys.filter((key) => !ptKeys.includes(key))).toEqual([]);
    expect(ptKeys.filter((key) => !keys.includes(key))).toEqual([]);
  });

  it.each(['pt', 'en', 'fr'] as const)('%s has no empty value', (locale) => {
    const empty = Object.entries(catalogues[locale])
      .filter(([, value]) => value.trim() === '')
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it.each(['en', 'fr'] as const)('%s uses the same placeholders as Portuguese', (locale) => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const mismatched = ptKeys.filter(
      (key) => JSON.stringify(placeholders(catalogues.pt[key]!)) !== JSON.stringify(placeholders(catalogues[locale][key] ?? ''))
    );
    expect(mismatched).toEqual([]);
  });

  it('fr differs from English only for words that are the same in both languages', () => {
    const same = ptKeys.filter((key) => catalogues.fr[key] === catalogues.en[key] && !SAME_IN_ENGLISH_AND_FRENCH_ALLOWED.has(key));
    expect(same).toEqual([]);
  });

  it('en differs from Portuguese only where it is documented', () => {
    const same = ptKeys.filter((key) => catalogues.en[key] === catalogues.pt[key] && !SAME_AS_PORTUGUESE_ALLOWED.has(key));
    expect(same).toEqual([]);
  });
});
