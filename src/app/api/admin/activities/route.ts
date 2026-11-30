import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activities } from '../../../../../drizzle/schema';
import { requireAdminApi } from '@/lib/auth/utils';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { ADMIN_ACTIVITIES_PAGE_SIZE, likePattern, parseAdminActivityStatus } from '@/lib/activities/admin-list';
import { activityFilterSchema, filterConditions, missingList, missingSelection } from '@/lib/admin/activity-admin';
import { createActivity, parseActivityWrite, verifyActivityExtras, verifyActivityGoals, verifyFormatAndFocus } from '@/lib/activities/write';

/** Admin list: search by name or code, a status filter and pages. `pending=true` stays as a shortcut for status=pending. */
export const GET = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const params = new URL(request.url).searchParams;
  const status = params.get('pending') === 'true' ? 'pending' : parseAdminActivityStatus(params.get('status'));
  const term = (params.get('q') ?? '').trim().slice(0, 100);
  const limit = Math.max(1, Math.min(100, Number.parseInt(params.get('limit') ?? '', 10) || ADMIN_ACTIVITIES_PAGE_SIZE));
  const offset = Math.max(0, Number.parseInt(params.get('offset') ?? '', 10) || 0);

  const extra: Record<string, string> = {};
  for (const key of ['format_id', 'focus_id', 'division', 'source_id', 'missing']) {
    const value = params.get(key);
    if (value) extra[key] = value;
  }
  const parsedFilters = activityFilterSchema.safeParse(extra);
  if (!parsedFilters.success) return apiErrors.validation('query', 'Filtro inválido');

  const conditions = [...filterConditions(parsedFilters.data)];
  if (status === 'pending') conditions.push(eq(activities.is_approved, false));
  if (status === 'published') conditions.push(eq(activities.is_approved, true));
  if (term) {
    const like = likePattern(term);
    conditions.push(or(ilike(activities.name, like), ilike(activities.external_id, like))!);
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, [count]] = await Promise.all([
    db
      .select({ id: activities.id, name: activities.name, is_approved: activities.is_approved, external_id: activities.external_id, ...missingSelection() })
      .from(activities)
      .where(where)
      .orderBy(desc(activities.created_at), activities.name)
      .limit(limit)
      .offset(offset),
    db.select({ total: sql<number>`count(*)::int` }).from(activities).where(where),
  ]);
  return NextResponse.json({
    activities: rows.map(({ missing_image, missing_objectives, missing_format, missing_focus, missing_risk, ...row }) => ({
      ...row,
      missing: missingList({ missing_image, missing_objectives, missing_format, missing_focus, missing_risk }),
    })),
    total: count?.total ?? 0,
    limit,
    offset,
  });
});

export const POST = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireAdminApi();
  if (gate.error) return gate.error;

  const body = await request.json();
  const parsed = parseActivityWrite(body);
  if (typeof parsed === 'string') {
    return apiErrors.validation('body', parsed);
  }

  const formatFocusError = await verifyFormatAndFocus(parsed);
  if (formatFocusError) return apiErrors.validation('body', formatFocusError);

  const goalError = await verifyActivityGoals(parsed);
  if (goalError) return apiErrors.validation('body', goalError);

  const extrasError = await verifyActivityExtras(parsed);
  if (extrasError) return apiErrors.validation('body', extrasError);

  const row = await createActivity(parsed, {
    createdBy: gate.user.id,
    isApproved: true,
  });
  return NextResponse.json({ activity: row }, { status: 201 });
});
