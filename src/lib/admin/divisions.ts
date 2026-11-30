import { AGE_GROUP_VALUES } from '@/lib/activities/category-values';

/** Dirigentes use the Clã objectives and have none of their own, so statistics by objective leave them out. */
export const COVERAGE_DIVISIONS = AGE_GROUP_VALUES.filter((division) => division !== 'leaders');
export type CoverageDivision = (typeof COVERAGE_DIVISIONS)[number];
