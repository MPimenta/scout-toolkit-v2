export const ADMIN_ACTIVITIES_PAGE_SIZE = 50;

export type AdminActivityStatus = 'all' | 'pending' | 'published';

export function parseAdminActivityStatus(value: string | null | undefined): AdminActivityStatus {
  return value === 'pending' || value === 'published' ? value : 'all';
}

/** Escapes % and _ so a typed search term is matched as plain text by ILIKE. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, '\\$&')}%`;
}
