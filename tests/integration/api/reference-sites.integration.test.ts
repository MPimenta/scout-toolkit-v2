import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET } from '@/app/api/sources/route';
import { insertActivities } from '../../helpers/activity-categories';
import { withTestDatabase, type TestDatabaseHandle } from '../../helpers/database';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { activitySources } from '../../../drizzle/schema';

describe('GET /api/sources', () => {
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    requireLocalTestDatabase();
    const setup: TestDatabaseHandle = await withTestDatabase();
    const db = setup.db;
    cleanup = setup.cleanup;
    await cleanup();

    const [trail] = await db
      .insert(activitySources)
      .values({ code: 'TRAIL-TEST', name: 'Trilho', url: 'https://www.boyscouttrail.com/' })
      .returning();

    const base = {
      description: 'Uma atividade',
      materials: 'Papel',
      approximate_duration_minutes: 20,
      effort_level: 'low' as const,
      is_approved: true,
    };
    await insertActivities(db, [
      { ...base, name: 'Livro 1', source_url: 'https://www.gutenberg.org/ebooks/1', age_groups: ['scouts'] },
      { ...base, name: 'Livro 2', source_url: 'https://www.gutenberg.org/ebooks/2', age_groups: ['scouts', 'rovers'] },
      // No own link: counts towards its source's site, as on the activity page.
      { ...base, name: 'Trilho', source_id: trail!.id, age_groups: ['cub_scouts'] },
      // PDFs and unknown sites are left out.
      { ...base, name: 'Folheto', source_url: 'https://aeaveiro.pt/folheto.pdf' },
      { ...base, name: 'Outro', source_url: 'https://example.org/jogo' },
      // Only approved activities count.
      { ...base, name: 'Proposta', source_url: 'https://www.gutenberg.org/ebooks/3', is_approved: false },
    ]);
  });

  afterAll(async () => {
    await cleanup?.();
  });

  it('lists each site once with the approved activities it feeds', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = (await response.json()) as { sites: { key: string; activityCount: number; ageGroups: string[] }[] };
    expect(body.sites.map((s) => [s.key, s.activityCount])).toEqual([
      ['gutenberg', 2],
      ['boyscouttrail', 1],
    ]);
    expect(body.sites[0]!.ageGroups).toEqual(['scouts', 'rovers']);
  });
});
