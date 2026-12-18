import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { validateUUID } from '@/lib/errors/error-handler';
import { loadDependencies } from '@/lib/admin/activity-admin';

/** What depends on the activity (programs, ratings, edit suggestions), shown before it is deleted. */
export const GET = withApiErrorHandler(async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const { id } = await params;
  if (!validateUUID(id).success) return apiErrors.validation('id', 'ID inválido');

  const [dependency] = await loadDependencies([id]);
  if (!dependency) return apiErrors.notFound('atividade', id);
  return NextResponse.json({ data: dependency });
});
