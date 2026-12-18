import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { loadRanking, rankingQuerySchema } from '@/lib/admin/ranking';

/** The activities most and least added to programs. Names and counts only: no program, owner or email. */
export const GET = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const raw: Record<string, string> = {};
  for (const key of ['period', 'division', 'format_id', 'focus_id', 'limit']) {
    const value = new URL(request.url).searchParams.get(key);
    if (value) raw[key] = value;
  }
  const parsed = rankingQuerySchema.safeParse(raw);
  if (!parsed.success) return apiErrors.validation('query', 'Filtro inválido');

  return NextResponse.json({ data: await loadRanking(parsed.data) });
});
