/** Shapes and constants shared by the admin activity list and its API, safe to import from the browser. */
export const MISSING_ITEMS = ['image', 'objectives', 'format', 'focus', 'risk'] as const;
export type MissingItem = (typeof MISSING_ITEMS)[number];

export const BULK_MAX_IDS = 200;

export interface Dependency {
  id: string;
  name: string;
  programs: number;
  reviews: number;
  suggestions: number;
}
