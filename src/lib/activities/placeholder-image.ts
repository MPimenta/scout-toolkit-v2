/**
 * Brand placeholders for activity images (decision 19 in `docs/context/decisions.md`).
 *
 * The catalogue shows no borrowed or generated art: an activity without its own image gets one of the
 * AEP brand placeholders in `public/activity-placeholders/`. The pick is random-looking but stable: it
 * comes from the activity id, so the same activity always shows the same placeholder and a new activity
 * gets one without any database write. An image that an admin or an artist uploads replaces it.
 */

/** File names are the brand colour of each placeholder (see `docs/brand-handoff.md`). */
export const ACTIVITY_PLACEHOLDERS = [
  '/activity-placeholders/aep-007777.png',
  '/activity-placeholders/aep-00A5A5.png',
  '/activity-placeholders/aep-0F2F5A.png',
  '/activity-placeholders/aep-154697.png',
  '/activity-placeholders/aep-2A5FB8.png',
  '/activity-placeholders/aep-33BFBF.png',
] as const;

/** FNV-1a over the id: cheap, deterministic and spreads UUIDs evenly over the placeholders. */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function placeholderImageFor(activityId: string): string {
  return ACTIVITY_PLACEHOLDERS[hash(activityId) % ACTIVITY_PLACEHOLDERS.length]!;
}

/** The image to show for an activity: its own image, else its placeholder. */
export function activityImage(activity: { id: string; image_url?: string | null }): { src: string; isPlaceholder: boolean } {
  const own = activity.image_url?.trim();
  if (own) return { src: own, isPlaceholder: false };
  return { src: placeholderImageFor(activity.id), isPlaceholder: true };
}
