import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';
import { decideFinding } from '@/lib/review/apply';

const bodySchema = z.object({
  decision: z.enum(['accepted', 'rejected']),
  reason: z.string().max(1000).nullish(),
});

export const POST = withApiErrorHandler(async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return apiErrors.notFound('proposta', id);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiErrors.validation('decision', 'Decisão inválida');

  const outcome = await decideFinding(id, gate.user.id, parsed.data.decision, parsed.data.reason ?? null);
  if (outcome.ok) return NextResponse.json({ data: { ok: true } });
  if (outcome.code === 'not_found') return apiErrors.notFound('proposta', id);
  return apiErrors.conflict(outcome.message);
});
