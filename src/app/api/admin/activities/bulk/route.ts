import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, createApiErrorResponse, withApiErrorHandler } from '@/lib/errors';
import { createError } from '@/lib/errors/error-handler';
import { applyBulkAction, bulkActionSchema } from '@/lib/admin/activity-admin';

/** Approve, unapprove or delete up to 200 activities at once. A delete is refused whole when a program uses one of them. */
export const POST = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const parsed = bulkActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiErrors.validation('body', 'Escolhe entre 1 e 200 atividades e uma ação válida');

  const outcome = await applyBulkAction(parsed.data.action, parsed.data.ids);
  if (!outcome.ok) {
    return createApiErrorResponse(
      createError('CONFLICT', 'Algumas atividades ainda são usadas em programas e não foram apagadas', { blockers: outcome.blockers }),
      409
    );
  }
  return NextResponse.json({ data: { affected: outcome.affected } });
});
