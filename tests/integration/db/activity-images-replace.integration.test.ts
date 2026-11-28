// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import { activities } from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { externalIdFromFileName } from '@/lib/activities/image-files';

const gate: { admin: boolean } = { admin: true };
vi.mock('@/lib/auth/utils', () => ({
  requireAdminApi: async () =>
    gate.admin ? { user: { id: 'admin-1' } } : { error: NextResponse.json({ error: { code: 'FORBIDDEN' } }, { status: 403 }) },
}));

const uploadData = vi.fn(async () => undefined);
vi.mock('@/lib/storage/images', async () => {
  const actual = await vi.importActual<typeof import('@/lib/storage/images')>('@/lib/storage/images');
  return {
    ...actual,
    getImageContainer: () => ({ createIfNotExists: async () => undefined, getBlockBlobClient: () => ({ uploadData }) }),
  };
});

import { POST } from '@/app/api/admin/activities/images/route';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];

function request(files: Array<{ name: string; bytes: number[] }>) {
  const body = new FormData();
  for (const file of files) body.append('file', new File([new Uint8Array(file.bytes)], file.name));
  return new NextRequest('http://localhost/api/admin/activities/images', { method: 'POST', body });
}

describe('externalIdFromFileName', () => {
  it('reads the activity code from the file name, whatever the case or folder', () => {
    expect(externalIdFromFileName('ATV-0002.png')).toBe('ATV-0002');
    expect(externalIdFromFileName('atv-0013.JPG')).toBe('ATV-0013');
    expect(externalIdFromFileName('fotos/ATV-0004.webp')).toBe('ATV-0004');
    expect(externalIdFromFileName('01.png')).toBeNull();
    expect(externalIdFromFileName('ATV-2.png')).toBeNull();
  });
});

describe('POST /api/admin/activities/images (DB)', () => {
  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    gate.admin = true;
    uploadData.mockClear();
    await db.insert(activities).values({
      external_id: 'ATV-9101',
      name: 'Jogo com imagem',
      description: 'Descrição',
      materials: 'Nada',
      instructions: 'Preparação. Desenvolvimento. Fecho e debriefing.',
      approximate_duration_minutes: 20,
      effort_level: 'medium',
      image_url: '/activity-illustrations/antiga.png',
    });
  });

  it('refuses non-admins and stores nothing', async () => {
    gate.admin = false;
    const response = await POST(request([{ name: 'ATV-9101.png', bytes: PNG }]));
    expect(response.status).toBe(403);
    expect(uploadData).not.toHaveBeenCalled();
  });

  it('replaces the picture of the activity named by the file and reports what it skipped', async () => {
    const response = await POST(
      request([
        { name: 'ATV-9101.png', bytes: PNG },
        { name: 'ATV-0000.png', bytes: PNG },
        { name: 'ATV-9101.pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
        { name: 'sem-codigo.png', bytes: PNG },
      ])
    );
    expect(response.status).toBe(200);
    const { data } = (await response.json()) as { data: { results: Array<{ status: string; previous_url?: string | null }> } };
    expect(data.results.map((item) => item.status)).toEqual(['replaced', 'unknown', 'invalid', 'invalid']);
    expect(data.results[0]?.previous_url).toBe('/activity-illustrations/antiga.png');

    expect(uploadData).toHaveBeenCalledTimes(1);
    const [row] = await db.select({ image_url: activities.image_url }).from(activities).where(eq(activities.external_id, 'ATV-9101'));
    expect(row?.image_url).toMatch(/^\/media\/activity-images\/[0-9a-f-]{36}\.png$/);
  });

  it('refuses a request with too many files', async () => {
    const files = Array.from({ length: 6 }, () => ({ name: 'ATV-9101.png', bytes: PNG }));
    const response = await POST(request(files));
    expect(response.status).toBe(400);
    expect(uploadData).not.toHaveBeenCalled();
  });
});
