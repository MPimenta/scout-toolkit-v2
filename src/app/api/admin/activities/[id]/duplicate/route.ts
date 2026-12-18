import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { validateUUID } from '@/lib/errors/error-handler';
import { duplicateActivity } from '@/lib/admin/activity-admin';

/** An unapproved copy of the activity, with its categories, objectives, SDGs and desafios. */
export const POST = withApiErrorHandler(async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const { id } = await params;
  if (!validateUUID(id).success) return apiErrors.validation('id', 'ID inválido');

  const copy = await duplicateActivity(id, gate.user.id);
  if (!copy) return apiErrors.notFound('atividade', id);
  return NextResponse.json({ data: copy }, { status: 201 });
});
