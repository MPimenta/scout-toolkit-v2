'use client';

import { useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLocale } from '@/components/locale/LocaleProvider';
import { LOCALES, LOCALE_OPTIONS, isLocale } from '@/lib/locale/catalog';

/** Tells screen readers the language changed, written in the new language. */
function Announcement({ show }: { show: boolean }) {
  const { locale, t } = useLocale();
  return (
    <span aria-live="polite" data-testid="locale-announcement" className="sr-only">
      {show ? t('locale.changed', { name: LOCALE_OPTIONS[locale].name }) : ''}
    </span>
  );
}

/**
 * Language menu. `menu` is a button with a globe and the language code that opens a radio list
 * (header). `list` shows the same choices inline, for the mobile sheet.
 */
export function LocaleSwitcher({ variant = 'menu' }: { variant?: 'menu' | 'list' }) {
  const { locale, setLocale, t } = useLocale();
  const [changed, setChanged] = useState(false);

  const choose = (value: string) => {
    if (!isLocale(value) || value === locale) return;
    setLocale(value);
    setChanged(true);
  };

  if (variant === 'list') {
    return (
      <div role="group" aria-label={t('locale.label')} className="flex flex-col gap-1">
        <p className="px-3 text-sm font-bold text-muted-foreground">{t('locale.label')}</p>
        {LOCALES.map((code) => {
          const option = LOCALE_OPTIONS[code];
          const current = code === locale;
          return (
            <Button
              key={code}
              type="button"
              variant={current ? 'secondary' : 'ghost'}
              lang={option.tag}
              aria-pressed={current}
              className="min-h-11 justify-start gap-2 px-3 text-base font-bold"
              onClick={() => choose(code)}
            >
              <span className="flex size-4 items-center justify-center">{current && <Check className="size-4" aria-hidden />}</span>
              {option.name}
            </Button>
          );
        })}
        <Announcement show={changed} />
      </div>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 min-w-11 gap-1.5 px-2"
            aria-label={`${t('locale.label')}: ${LOCALE_OPTIONS[locale].name}`}
          >
            <Globe className="size-5" aria-hidden />
            <span aria-hidden className="text-sm font-bold uppercase">
              {LOCALE_OPTIONS[locale].tag}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuRadioGroup value={locale} onValueChange={choose} aria-label={t('locale.label')}>
            {LOCALES.map((code) => (
              <DropdownMenuRadioItem
                key={code}
                value={code}
                lang={LOCALE_OPTIONS[code].tag}
                className="min-h-11 text-base"
              >
                {LOCALE_OPTIONS[code].name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Announcement show={changed} />
    </>
  );
}
