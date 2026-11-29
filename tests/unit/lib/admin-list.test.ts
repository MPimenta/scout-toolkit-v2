import { describe, expect, it } from 'vitest';
import { likePattern, parseAdminActivityStatus } from '@/lib/activities/admin-list';

describe('admin activity list helpers', () => {
  it('accepts only the known statuses', () => {
    expect(parseAdminActivityStatus('pending')).toBe('pending');
    expect(parseAdminActivityStatus('published')).toBe('published');
    expect(parseAdminActivityStatus('all')).toBe('all');
    expect(parseAdminActivityStatus('x')).toBe('all');
    expect(parseAdminActivityStatus(null)).toBe('all');
  });

  it('escapes LIKE wildcards in a search term', () => {
    expect(likePattern('jogo')).toBe('%jogo%');
    expect(likePattern('50%')).toBe('%50\\%%');
    expect(likePattern('a_b')).toBe('%a\\_b%');
    expect(likePattern('a\\b')).toBe('%a\\\\b%');
  });
});
