import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activities, activityAgeGroups, activityFormats, activitySources } from '../../../../drizzle/schema';
import { handleApiError } from '@/lib/errors';
import { summariseReferenceSites, type SourceActivityRow } from '@/lib/sources/reference-sites';

/** Public: the websites the approved catalogue comes from, with how many activities each one feeds. */
export async function GET() {
  try {
    const rows = await db
      .select({
        id: activities.id,
        sourceUrl: activities.source_url,
        sourceDefaultUrl: activitySources.url,
        formatName: activityFormats.name,
      })
      .from(activities)
      .leftJoin(activitySources, eq(activities.source_id, activitySources.id))
      .leftJoin(activityFormats, eq(activities.format_id, activityFormats.id))
      .where(eq(activities.is_approved, true));

    const ages = await db
      .select({ activityId: activityAgeGroups.activity_id, ageGroup: activityAgeGroups.age_group })
      .from(activityAgeGroups)
      .innerJoin(activities, eq(activityAgeGroups.activity_id, activities.id))
      .where(eq(activities.is_approved, true));
    const agesByActivity = new Map<string, string[]>();
    for (const { activityId, ageGroup } of ages) {
      agesByActivity.set(activityId, [...(agesByActivity.get(activityId) ?? []), ageGroup]);
    }

    const input: SourceActivityRow[] = rows.map((row) => ({
      sourceUrl: row.sourceUrl,
      sourceDefaultUrl: row.sourceDefaultUrl,
      formatName: row.formatName,
      ageGroups: agesByActivity.get(row.id) ?? [],
    }));

    return NextResponse.json({ sites: summariseReferenceSites(input) });
  } catch (error) {
    return handleApiError(error, 'Error fetching reference sites:');
  }
}
