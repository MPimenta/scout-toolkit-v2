import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIVITY_PLACEHOLDERS, activityImage, placeholderImageFor } from '@/lib/activities/placeholder-image';
import changeSet from '../../../catalogue/changes/2026-12-20-placeholder-images.json';

describe('activity placeholders', () => {
  it('ships every placeholder file under public/', () => {
    for (const src of ACTIVITY_PLACEHOLDERS) expect(existsSync(path.join(process.cwd(), 'public', src))).toBe(true);
  });

  it('gives the same activity the same placeholder every time', () => {
    const id = '3f0c2a4e-8d1b-4c6f-9e2a-1b2c3d4e5f60';
    expect(placeholderImageFor(id)).toBe(placeholderImageFor(id));
    expect(ACTIVITY_PLACEHOLDERS).toContain(placeholderImageFor(id));
  });

  it('spreads many activities over all six placeholders', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 1200; i++) {
      const id = `00000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`;
      const src = placeholderImageFor(id);
      counts.set(src, (counts.get(src) ?? 0) + 1);
    }
    expect(counts.size).toBe(ACTIVITY_PLACEHOLDERS.length);
    for (const n of counts.values()) expect(n).toBeGreaterThan(100);
  });

  it('keeps an activity’s own image and falls back to the placeholder', () => {
    expect(activityImage({ id: 'a', image_url: '/media/activity-images/x.webp' })).toEqual({ src: '/media/activity-images/x.webp', isPlaceholder: false });
    expect(activityImage({ id: 'a', image_url: '  ' }).isPlaceholder).toBe(true);
    expect(activityImage({ id: 'a', image_url: null }).src).toBe(placeholderImageFor('a'));
    expect(activityImage({ id: 'a' }).isPlaceholder).toBe(true);
  });

  it('removes every catalogue image in the December 2026 set, and no earlier illustration is still served', () => {
    expect(changeSet.changes.length).toBeGreaterThan(1000);
    expect(changeSet.changes.every((c) => c.image_url === null)).toBe(true);
    expect(existsSync(path.join(process.cwd(), 'public', 'activity-illustrations'))).toBe(false);
  });
});
