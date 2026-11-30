import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activities } from '../../../../../../drizzle/schema';
import { requireAdminApi } from '@/lib/auth/utils';
import { externalIdFromFileName, type ImageReplaceResult } from '@/lib/activities/image-files';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { detectImageType, IMAGE_MAX_BYTES, IMAGE_TYPES, MEDIA_PATH_PREFIX } from '@/lib/storage/image-type';
import { getImageContainer, StorageNotConfiguredError } from '@/lib/storage/images';

export const runtime = 'nodejs';

const MAX_FILES = 5;

/** Replaces the picture of the activities named by the files (ATV-0002.png → activity ATV-0002). Admin only. */
export const POST = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiErrors.validation('file', 'Pedido inválido.');
  }
  const files = form.getAll('file').filter((value): value is File => typeof value !== 'string');
  if (files.length === 0 || files.length > MAX_FILES) {
    return apiErrors.validation('file', `Envia entre 1 e ${MAX_FILES} imagens por pedido.`);
  }

  let container;
  try {
    container = getImageContainer();
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) {
      return apiErrors.unavailable('O carregamento de imagens não está disponível neste momento.');
    }
    throw error;
  }
  if (process.env['AZURE_STORAGE_CONNECTION_STRING']) await container.createIfNotExists();

  const results: ImageReplaceResult[] = [];
  for (const file of files) {
    const externalId = externalIdFromFileName(file.name);
    if (!externalId || file.size > IMAGE_MAX_BYTES) {
      results.push({ file: file.name, external_id: externalId, status: 'invalid' });
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = detectImageType(bytes);
    if (!type) {
      results.push({ file: file.name, external_id: externalId, status: 'invalid' });
      continue;
    }
    const [activity] = await db
      .select({ id: activities.id, image_url: activities.image_url })
      .from(activities)
      .where(eq(activities.external_id, externalId))
      .limit(1);
    if (!activity) {
      results.push({ file: file.name, external_id: externalId, status: 'unknown' });
      continue;
    }

    const { extension, contentType } = IMAGE_TYPES[type];
    const name = `${randomUUID()}.${extension}`;
    await container.getBlockBlobClient(name).uploadData(bytes, { blobHTTPHeaders: { blobContentType: contentType } });
    // The picture does not change what a review reads, so updated_at is left alone.
    await db.update(activities).set({ image_url: `${MEDIA_PATH_PREFIX}${name}` }).where(eq(activities.id, activity.id));
    results.push({ file: file.name, external_id: externalId, status: 'replaced', previous_url: activity.image_url });
  }

  return NextResponse.json({ data: { results } });
});
