import { describe, expect, it } from 'vitest';
import pt from '@/messages/pt.json';
import {
  REFERENCE_SITES,
  siteForLink,
  summariseReferenceSites,
  type SourceActivityRow,
} from '@/lib/sources/reference-sites';

function row(sourceUrl: string | null, ageGroups: string[] = [], formatName: string | null = null, sourceDefaultUrl: string | null = null): SourceActivityRow {
  return { sourceUrl, sourceDefaultUrl, ageGroups, formatName };
}

describe('siteForLink', () => {
  it('matches a page of a site, with or without www', () => {
    expect(siteForLink('https://www.gutenberg.org/ebooks/25660')?.key).toBe('gutenberg');
    expect(siteForLink('https://gutenberg.org/ebooks/13022')?.key).toBe('gutenberg');
    expect(siteForLink('https://www.scouts.org.uk/activities/some-game/')?.key).toBe('scoutsUk');
  });

  it('honours a path prefix on a shared host', () => {
    expect(siteForLink('https://home.scoutnet.de/~hiesfeld/books/games/g12.htm')?.key).toBe('scoutnetBp');
    expect(siteForLink('https://home.scoutnet.de/~someone-else/')).toBeNull();
  });

  it('leaves out PDFs, unknown hosts and anything that is not a web link', () => {
    expect(siteForLink('https://aeaveiro.pt/biblioteca/download/842/x.pdf')).toBeNull();
    expect(siteForLink('https://play14.org/files/game.PDF')).toBeNull();
    expect(siteForLink('https://example.org/game')).toBeNull();
    expect(siteForLink('javascript:alert(1)')).toBeNull();
    expect(siteForLink('not a url')).toBeNull();
    expect(siteForLink(null)).toBeNull();
  });

  it('does not match a host that only ends with the same letters', () => {
    expect(siteForLink('https://notgutenberg.org/ebooks/1')).toBeNull();
  });
});

describe('summariseReferenceSites', () => {
  it('counts activities per site, falling back to the source link, and drops sites with none', () => {
    const sites = summariseReferenceSites([
      row('https://www.gutenberg.org/ebooks/1', ['scouts'], 'Jogo'),
      row('https://www.gutenberg.org/ebooks/2', ['scouts', 'rovers'], 'Jogo'),
      row(null, ['cub_scouts'], 'Jogo', 'https://www.boyscouttrail.com/'),
      row('https://aeaveiro.pt/a.pdf', ['scouts']),
      row(null),
    ]);
    expect(sites.map((s) => [s.key, s.activityCount])).toEqual([
      ['gutenberg', 2],
      ['boyscouttrail', 1],
    ]);
  });

  it('keeps the main divisions (a fifth or more, youngest first) and up to three formats, most frequent first', () => {
    const rows = [
      ...Array.from({ length: 6 }, () => row('https://play14.org/games/a', ['rovers', 'leaders'], 'Quebra-gelo')),
      ...Array.from({ length: 3 }, () => row('https://play14.org/games/b', ['adventurers'], 'Desafio/Iniciativa')),
      row('https://play14.org/games/c', ['cub_scouts'], 'Jogo'),
      row('https://play14.org/games/d', ['scouts'], 'Expressão criativa'),
    ];
    const [site] = summariseReferenceSites(rows);
    expect(site?.ageGroups).toEqual(['adventurers', 'rovers', 'leaders']);
    expect(site?.formats).toEqual(['Quebra-gelo', 'Desafio/Iniciativa', 'Expressão criativa']);
  });
});

describe('REFERENCE_SITES', () => {
  it('has unique keys and hosts and an https link for every site', () => {
    expect(new Set(REFERENCE_SITES.map((s) => s.key)).size).toBe(REFERENCE_SITES.length);
    for (const site of REFERENCE_SITES) {
      expect(site.url.startsWith('https://')).toBe(true);
      expect(siteForLink(site.url)?.key).toBe(site.key);
    }
  });

  it('has a name, description and licence line for every site', () => {
    const copy = pt.sources.sites as Record<string, { name?: string; description?: string; licence?: string }>;
    for (const site of REFERENCE_SITES) {
      expect(copy[site.key]?.name, site.key).toBeTruthy();
      expect(copy[site.key]?.description, site.key).toBeTruthy();
      expect(copy[site.key]?.licence, site.key).toBeTruthy();
    }
  });
});
