import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { loadCoverage } from '@/lib/admin/coverage';
import { parseCoverageQuery } from '@/lib/admin/coverage-query';

/** Coverage of the educational framework by the approved catalogue and by the activities leaders put in programs. */
export const GET = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const parsed = parseCoverageQuery(new URL(request.url).searchParams);
  if ('error' in parsed) return apiErrors.validation('query', 'Filtro inválido');

  return NextResponse.json({ data: await loadCoverage(parsed.filters) });
});
