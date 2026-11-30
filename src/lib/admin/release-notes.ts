/**
 * Reads docs/release-notes.md. The format is small and fixed:
 *
 *   ## <version> · <date> · <planeada|lançada>
 *   One optional summary line.
 *   ### Novo | ### Melhorado | ### Corrigido
 *   - an item (alteração: <openspec-change>)
 *
 * Only those headings and list items are read. Everything else is left alone and nothing is ever
 * interpreted as markup: the parser returns plain text, and the page prints it as text.
 */
export const RELEASE_CATEGORIES = ['Novo', 'Melhorado', 'Corrigido'] as const;
export type ReleaseCategory = (typeof RELEASE_CATEGORIES)[number];
export type ReleaseStatus = 'planeada' | 'lançada';

export interface ReleaseItem {
  text: string;
  /** The OpenSpec change that delivers the item, when the line ends with "(alteração: name)". */
  change: string | null;
}

export interface Release {
  version: string;
  date: string;
  status: ReleaseStatus;
  summary: string | null;
  items: Record<ReleaseCategory, ReleaseItem[]>;
}

export interface ParsedReleaseNotes {
  releases: Release[];
  /** Lines the parser could not use: a release heading without a valid status, items outside a category, and so on. */
  skipped: string[];
}

const RELEASE_HEADING = /^##\s+(.+?)\s+·\s+(.+?)\s+·\s+(planeada|lançada)\s*$/;
const CATEGORY_HEADING = /^###\s+(Novo|Melhorado|Corrigido)\s*$/;
const ITEM = /^-\s+(.*\S)\s*$/;
const CHANGE_SUFFIX = /\s*\(alteração:\s*([a-z0-9][a-z0-9-]*)\)\s*$/;

function emptyItems(): Record<ReleaseCategory, ReleaseItem[]> {
  return { Novo: [], Melhorado: [], Corrigido: [] };
}

export function parseReleaseNotes(text: string): ParsedReleaseNotes {
  const releases: Release[] = [];
  const skipped: string[] = [];
  let current: Release | null = null;
  // A heading that starts a release but cannot be read: its whole section is skipped.
  let skippingSection = false;
  let category: ReleaseCategory | null = null;
  let sawCategory = false;

  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (line.trim() === '') continue;

    if (line.startsWith('## ')) {
      const match = RELEASE_HEADING.exec(line);
      category = null;
      sawCategory = false;
      if (!match) {
        // The first "## " blocks of the file (format, rule) are documentation, not releases: only a heading with the
        // pieces of a release (two "·" separators) is reported when it is wrong.
        const looksLikeRelease = (line.match(/·/g) ?? []).length >= 1;
        skippingSection = true;
        current = null;
        if (looksLikeRelease) skipped.push(line);
        continue;
      }
      skippingSection = false;
      current = { version: match[1]!, date: match[2]!, status: match[3] as ReleaseStatus, summary: null, items: emptyItems() };
      releases.push(current);
      continue;
    }

    if (skippingSection || !current) continue;

    const categoryMatch = CATEGORY_HEADING.exec(line);
    if (categoryMatch) {
      category = categoryMatch[1] as ReleaseCategory;
      sawCategory = true;
      continue;
    }
    if (line.startsWith('### ')) {
      category = null;
      sawCategory = true;
      skipped.push(line);
      continue;
    }

    const item = ITEM.exec(line);
    if (item) {
      if (!category) {
        skipped.push(line);
        continue;
      }
      const body = item[1]!;
      const change = CHANGE_SUFFIX.exec(body);
      current.items[category].push({ text: change ? body.replace(CHANGE_SUFFIX, '') : body, change: change ? change[1]! : null });
      continue;
    }

    // One summary line right after the heading; any other line is not part of the format.
    if (!sawCategory && current.summary === null) {
      current.summary = line.trim();
    } else {
      skipped.push(line);
    }
  }

  // Newest first: by date text (a month or a day), then by version.
  releases.sort((a, b) => b.date.localeCompare(a.date) || b.version.localeCompare(a.version, 'pt', { numeric: true }));
  return { releases, skipped };
}

/** A release as plain text: the heading line, the summary, then the items by category, one per line. */
export function releaseAsText(release: Release): string {
  const lines = [`${release.version} · ${release.date} · ${release.status}`];
  if (release.summary) lines.push(release.summary);
  for (const category of RELEASE_CATEGORIES) {
    const items = release.items[category];
    if (items.length === 0) continue;
    lines.push('', category);
    for (const item of items) lines.push(`- ${item.text}${item.change ? ` (alteração: ${item.change})` : ''}`);
  }
  return lines.join('\n');
}
