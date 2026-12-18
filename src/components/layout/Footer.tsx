'use client';

import Link from 'next/link';
import { useLocale } from '@/components/locale/LocaleProvider';

export function Footer() {
  const { t } = useLocale();

  return (
    <footer className="on-blue border-t bg-blue-dark pb-[var(--safe-bottom)] text-primary-foreground">
      <div className="container flex flex-col items-center justify-between gap-4 py-10 md:h-24 md:flex-row md:py-0">
        <div className="flex flex-col items-center gap-4 px-8 md:flex-row md:gap-2 md:px-0">
          <p className="text-center text-sm leading-loose text-primary-foreground md:text-left">
            {t('footer.copyright', { year: new Date().getFullYear() })}
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center text-sm font-bold text-primary-foreground underline-offset-4 hover:text-teal-light hover:underline md:min-h-6"
          >
            {t('footer.privacy')}
          </Link>
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center text-sm font-bold text-primary-foreground underline-offset-4 hover:text-teal-light hover:underline md:min-h-6"
          >
            {t('footer.terms')}
          </Link>
        </div>
      </div>
    </footer>
  );
}
