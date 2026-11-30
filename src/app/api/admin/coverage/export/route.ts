import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { buildCoverageWorkbook, loadCoverage } from '@/lib/admin/coverage';
import { parseCoverageQuery } from '@/lib/admin/coverage-query';

/** The current coverage view as an Excel file: one row per objective-division pair, and a sheet of desafios. */
export const GET = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const parsed = parseCoverageQuery(new URL(request.url).searchParams);
  if ('error' in parsed) return apiErrors.validation('query', 'Filtro inválido');

  const buffer = buildCoverageWorkbook(await loadCoverage(parsed.filters));
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="cobertura.xlsx"',
      'Content-Length': buffer.length.toString(),
    },
  });
});
