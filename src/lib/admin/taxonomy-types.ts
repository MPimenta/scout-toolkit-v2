/** Shapes shared by the format and focus admin API and page, safe to import from the browser. */
export type ValueKind = 'activity-formats' | 'activity-focuses';

export interface ValueUsage {
  id: string;
  code: string;
  name: string;
  description: string | null;
  position: number;
  is_managed: boolean;
  /** Activities that use the value (a focus counts once per activity, as main or secondary). */
  usage: number;
}
