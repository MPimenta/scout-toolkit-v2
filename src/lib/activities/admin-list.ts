export const ADMIN_ACTIVITIES_PAGE_SIZE = 50;

export type AdminActivityStatus = 'all' | 'pending' | 'published';

export function parseAdminActivityStatus(value: string | null | undefined): AdminActivityStatus {
  return value === 'pending' || value === 'published' ? value : 'all';
}

export { likePattern } from '@/lib/db/like';
