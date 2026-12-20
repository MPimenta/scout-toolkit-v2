import { AGE_GROUP_VALUES } from '../../../drizzle/schema/category-values';

/**
 * Websites the catalogue's activities come from, shown on /about/sources so leaders can explore further.
 * One entry per website, never per page: an activity counts towards a site when its link (or its source's
 * link) is on that site's host. PDFs and books without a link are left out on purpose.
 * Names, descriptions and licence lines are page copy in the message files (`sources.sites.<key>.*`).
 */
export type ReferenceSiteKey =
  | 'gutenberg'
  | 'boyscouttrail'
  | 'scoutnetBp'
  | 'scoutsUk'
  | 'ysafe'
  | 'liberatingStructures'
  | 'woodcraft'
  | 'dropIn'
  | 'wackyscouter'
  | 'play14'
  | 'bookdome';

export interface ReferenceSite {
  key: ReferenceSiteKey;
  /** Host the activity links are matched on (subdomains included, `www.` ignored). */
  host: string;
  /** Optional path prefix, for a site that is one section of a larger host. */
  pathPrefix?: string;
  /** Where the card links to: the site's home or the section we use. */
  url: string;
  /** Main language of the site (labels in `sources.language.*`). */
  language: 'en' | 'pt' | 'multi';
  /** The licence asks for attribution, so the card shows it as the attribution line. */
  attributionRequired: boolean;
}

export const REFERENCE_SITES: readonly ReferenceSite[] = [
  { key: 'gutenberg', host: 'gutenberg.org', url: 'https://www.gutenberg.org/', language: 'en', attributionRequired: false },
  { key: 'boyscouttrail', host: 'boyscouttrail.com', url: 'https://www.boyscouttrail.com/', language: 'en', attributionRequired: false },
  {
    key: 'scoutnetBp',
    host: 'home.scoutnet.de',
    pathPrefix: '/~hiesfeld/books/games',
    url: 'https://home.scoutnet.de/~hiesfeld/books/games/index.htm',
    language: 'en',
    attributionRequired: false,
  },
  { key: 'scoutsUk', host: 'scouts.org.uk', url: 'https://www.scouts.org.uk/activities/', language: 'en', attributionRequired: false },
  { key: 'ysafe', host: 'ysafe.net', url: 'https://ysafe.net/', language: 'multi', attributionRequired: false },
  {
    key: 'liberatingStructures',
    host: 'liberatingstructures.com',
    url: 'https://www.liberatingstructures.com/',
    language: 'en',
    attributionRequired: true,
  },
  { key: 'woodcraft', host: 'thewoodcraft.org', url: 'https://thewoodcraft.org/', language: 'en', attributionRequired: false },
  { key: 'dropIn', host: 'drop-in.eu', url: 'https://drop-in.eu/', language: 'en', attributionRequired: false },
  { key: 'wackyscouter', host: 'wackyscouter.org', url: 'https://wackyscouter.org/', language: 'en', attributionRequired: false },
  { key: 'play14', host: 'play14.org', url: 'https://play14.org/games', language: 'en', attributionRequired: true },
  { key: 'bookdome', host: 'bookdome.com', url: 'https://bookdome.com/', language: 'en', attributionRequired: false },
];

function parseLink(link: string): URL | null {
  try {
    const url = new URL(link.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function isPdf(url: URL): boolean {
  return url.pathname.toLowerCase().endsWith('.pdf');
}

/** The reference site a link belongs to, or null (unknown host, PDF, or not a web link). */
export function siteForLink(link: string | null | undefined): ReferenceSite | null {
  if (!link) return null;
  const url = parseLink(link);
  if (!url || isPdf(url)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  return (
    REFERENCE_SITES.find(
      (site) =>
        (host === site.host || host.endsWith(`.${site.host}`)) &&
        (!site.pathPrefix || url.pathname.startsWith(site.pathPrefix))
    ) ?? null
  );
}

export type AgeGroupCode = (typeof AGE_GROUP_VALUES)[number];

/** One approved activity, as the sources page needs it. */
export interface SourceActivityRow {
  sourceUrl: string | null;
  /** The source's own link, used when the activity has none (as on the activity page). */
  sourceDefaultUrl: string | null;
  ageGroups: readonly string[];
  formatName: string | null;
}

export interface ReferenceSiteSummary {
  key: ReferenceSiteKey;
  url: string;
  language: ReferenceSite['language'];
  attributionRequired: boolean;
  activityCount: number;
  /** Divisions with at least a fifth of the site's activities, youngest first. */
  ageGroups: AgeGroupCode[];
  /** Up to three formats, most frequent first. */
  formats: string[];
}

const MAIN_DIVISION_SHARE = 0.2;
const MAX_FORMATS = 3;

function ranked(counts: Map<string, number>): string[] {
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value]) => value);
}

function isAgeGroup(value: string): value is AgeGroupCode {
  return (AGE_GROUP_VALUES as readonly string[]).includes(value);
}

/** Every reference site with the activities it feeds, in REFERENCE_SITES order; sites with none are dropped. */
export function summariseReferenceSites(rows: readonly SourceActivityRow[]): ReferenceSiteSummary[] {
  const buckets = new Map<ReferenceSiteKey, { count: number; ages: Map<string, number>; formats: Map<string, number> }>();

  for (const row of rows) {
    const site = siteForLink(row.sourceUrl || row.sourceDefaultUrl);
    if (!site) continue;
    const bucket = buckets.get(site.key) ?? { count: 0, ages: new Map(), formats: new Map() };
    bucket.count += 1;
    for (const age of new Set(row.ageGroups)) bucket.ages.set(age, (bucket.ages.get(age) ?? 0) + 1);
    if (row.formatName) bucket.formats.set(row.formatName, (bucket.formats.get(row.formatName) ?? 0) + 1);
    buckets.set(site.key, bucket);
  }

  return REFERENCE_SITES.flatMap((site) => {
    const bucket = buckets.get(site.key);
    if (!bucket) return [];
    const ageGroups = ranked(bucket.ages)
      .filter((age) => (bucket.ages.get(age) ?? 0) >= bucket.count * MAIN_DIVISION_SHARE)
      .filter(isAgeGroup)
      .sort((a, b) => AGE_GROUP_VALUES.indexOf(a) - AGE_GROUP_VALUES.indexOf(b));
    return [
      {
        key: site.key,
        url: site.url,
        language: site.language,
        attributionRequired: site.attributionRequired,
        activityCount: bucket.count,
        ageGroups,
        formats: ranked(bucket.formats).slice(0, MAX_FORMATS),
      },
    ];
  });
}
