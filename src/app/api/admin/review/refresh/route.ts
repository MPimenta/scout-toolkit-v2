import { NextResponse } from 'next/server';
import { withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';
import { refreshChallengeFindings } from '@/lib/review/refresh';

/** Adds the new challenge checks to proposals that already exist. Append-only, no model call. */
export const POST = withApiErrorHandler(async () => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;

  const result = await refreshChallengeFindings();
  return NextResponse.json({ data: result });
});
