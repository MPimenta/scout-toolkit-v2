import { NextResponse } from 'next/server';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';
import { importReview, reviewImportSchema } from '@/lib/review/import';

/** Queues a review done outside the app, as proposals for the reviewers to accept or reject. */
export const POST = withApiErrorHandler(async (request: Request) => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;

  const body: unknown = await request.json().catch(() => null);
  const parsed = reviewImportSchema.safeParse(body);
  if (!parsed.success) return apiErrors.validation('ficheiro', 'O ficheiro de revisão não é válido');

  const result = await importReview(gate.user.id, parsed.data);
  return NextResponse.json({ data: result }, { status: result.imported > 0 ? 201 : 200 });
});
