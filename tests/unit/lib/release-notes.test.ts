import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseReleaseNotes, releaseAsText } from '@/lib/admin/release-notes';
import { loadReleaseNotes } from '@/lib/admin/release-notes-file';

const SAMPLE = `# Notas de versão

## Formato
Isto é documentação e não é lido como versão.

## 2026.11 · 2026-11-11 · lançada
Resumo da versão.

### Novo
- Cobertura do catálogo (alteração: admin-revamp)
- Ranking

### Corrigido
- Um erro

## 2026.12 · 2026-12 · planeada

### Melhorado
- Algo planeado (alteração: catalogue-translations)
`;

describe('parseReleaseNotes', () => {
  it('reads a release with its version, date, status, summary and items by category', () => {
    const { releases, skipped } = parseReleaseNotes(SAMPLE);
    const released = releases.find((release) => release.version === '2026.11')!;
    expect(released).toMatchObject({ date: '2026-11-11', status: 'lançada', summary: 'Resumo da versão.' });
    expect(released.items.Novo).toEqual([
      { text: 'Cobertura do catálogo', change: 'admin-revamp' },
      { text: 'Ranking', change: null },
    ]);
    expect(released.items.Corrigido).toEqual([{ text: 'Um erro', change: null }]);
    expect(released.items.Melhorado).toEqual([]);
    expect(skipped).toEqual([]);
  });

  it('reads a planned release with a month as its date, and lists releases newest first', () => {
    const { releases } = parseReleaseNotes(SAMPLE);
    expect(releases.map((release) => [release.version, release.status])).toEqual([
      ['2026.12', 'planeada'],
      ['2026.11', 'lançada'],
    ]);
    expect(releases[0]!.items.Melhorado[0]).toEqual({ text: 'Algo planeado', change: 'catalogue-translations' });
  });

  it('skips a release heading without a valid status, with its items, and keeps the other releases', () => {
    const text = `## 2026.10 · 2026-10-01 · talvez\n### Novo\n- Perdido\n\n${SAMPLE}`;
    const { releases, skipped } = parseReleaseNotes(text);
    expect(releases.map((release) => release.version)).toEqual(['2026.12', '2026.11']);
    expect(skipped).toEqual(['## 2026.10 · 2026-10-01 · talvez']);
  });

  it('reports items outside a category and unknown lines inside a release', () => {
    const { releases, skipped } = parseReleaseNotes('## 1.0 · 2026-01-01 · lançada\n- sem categoria\n### Novo\n- bom\nlinha estranha\n### Outro\n- fora');
    expect(releases[0]!.items.Novo).toEqual([{ text: 'bom', change: null }]);
    expect(skipped).toEqual(['- sem categoria', 'linha estranha', '### Outro', '- fora']);
  });

  it('leaves markup as plain text', () => {
    const { releases } = parseReleaseNotes('## 1.0 · 2026-01-01 · lançada\n### Novo\n- <script>alert(1)</script> e [um link](https://evil.example) e **negrito**');
    expect(releases[0]!.items.Novo[0]!.text).toBe('<script>alert(1)</script> e [um link](https://evil.example) e **negrito**');
  });

  it('gives nothing for an empty file', () => {
    expect(parseReleaseNotes('')).toEqual({ releases: [], skipped: [] });
  });

  it('only takes a change name written as a change name', () => {
    const { releases } = parseReleaseNotes('## 1.0 · 2026-01-01 · lançada\n### Novo\n- Item (alteração: Nome Com Espaços)\n- Outro (alteração: ok-name)');
    expect(releases[0]!.items.Novo).toEqual([
      { text: 'Item (alteração: Nome Com Espaços)', change: null },
      { text: 'Outro', change: 'ok-name' },
    ]);
  });
});

describe('releaseAsText', () => {
  it('gives the heading and the items by category, one per line', () => {
    const [release] = parseReleaseNotes(SAMPLE).releases.filter((item) => item.version === '2026.11');
    expect(releaseAsText(release!)).toBe(
      ['2026.11 · 2026-11-11 · lançada', 'Resumo da versão.', '', 'Novo', '- Cobertura do catálogo (alteração: admin-revamp)', '- Ranking', '', 'Corrigido', '- Um erro'].join('\n')
    );
  });
});

describe('the real file', () => {
  it('docs/release-notes.md follows the format: releases, no unread lines, a planned one and a released one', () => {
    const { releases, skipped } = parseReleaseNotes(readFileSync(path.join(process.cwd(), 'docs', 'release-notes.md'), 'utf8'));
    expect(skipped).toEqual([]);
    expect(releases.length).toBeGreaterThan(2);
    expect(releases.some((release) => release.status === 'planeada')).toBe(true);
    expect(releases.some((release) => release.status === 'lançada')).toBe(true);
    for (const release of releases) {
      const total = Object.values(release.items).reduce((sum, items) => sum + items.length, 0);
      expect(total, release.version).toBeGreaterThan(0);
    }
  });

  it('is declared in the build, so the deployed bundle carries it', async () => {
    vi.resetModules();
    const config = (await import('../../../next.config')).default as { outputFileTracingIncludes?: Record<string, string[]> };
    expect(config.outputFileTracingIncludes?.['/admin/notas-de-versao']).toContain('./docs/release-notes.md');
  });

  it('loads as null when the file is not there', async () => {
    expect(await loadReleaseNotes(path.join(process.cwd(), 'docs', 'does-not-exist.md'))).toBeNull();
    expect(await loadReleaseNotes()).not.toBeNull();
  });
});
