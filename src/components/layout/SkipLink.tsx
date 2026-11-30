'use client';

import { useLocale } from '@/components/locale/LocaleProvider';

/** First focusable element of every page: hidden until it is focused, then jumps to the main content. */
export function SkipLink() {
  const { t } = useLocale();
  return (
    <a
      href="#main"
      className="sr-only rounded-md bg-primary px-4 py-3 text-sm font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {t('nav.skipToContent')}
    </a>
  );
}
