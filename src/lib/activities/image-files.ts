const EXTERNAL_ID = /^ATV-\d{4,6}$/;

export type ImageReplaceStatus = 'replaced' | 'unknown' | 'invalid';

export interface ImageReplaceResult {
  file: string;
  external_id: string | null;
  status: ImageReplaceStatus;
  previous_url?: string | null;
}

/** "atv-0002.PNG" -> "ATV-0002": the activity a file belongs to is named in the file name. */
export function externalIdFromFileName(name: string): string | null {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').trim().toUpperCase();
  return EXTERNAL_ID.test(base) ? base : null;
}
