'use client';

import { useLocale } from '@/components/locale/LocaleProvider';

/** The one loading state for a whole page: a spinner with a text label that a screen reader announces. */
export function PageLoading({ label }: { label?: string }) {
  const { t } = useLocale();
  return (
    <div role="status" className="container mx-auto px-4 py-8">
      <div className="flex h-64 flex-col items-center justify-center gap-4">
        <div aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">{label ?? t('common.loading')}</p>
      </div>
    </div>
  );
}
