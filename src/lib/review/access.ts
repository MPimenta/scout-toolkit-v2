import { NextResponse } from 'next/server';
import { apiErrors } from '@/lib/errors';
import { requireAdminApi } from '@/lib/auth/utils';
import { canReview } from './reviewers';

export { canReview, parseReviewerEmails } from './reviewers';


/** Admin session plus the reviewer allow-list. Returns the error response or the signed-in user. */
export async function requireReviewerApi(): Promise<{ error: NextResponse } | { user: { id: string; email?: string | null } }> {
  const gate = await requireAdminApi();
  if ('error' in gate && gate.error) return { error: gate.error };
  const user = gate.user as { id: string; email?: string | null } | undefined;
  if (!user) return { error: apiErrors.forbidden('Acesso de revisor necessário') as NextResponse };
  if (!canReview(user.email)) {
    return { error: apiErrors.forbidden('Não tem permissão para rever propostas') as NextResponse };
  }
  return { user };
}
