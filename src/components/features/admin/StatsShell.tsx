'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/locale/LocaleProvider';
import { useFeature } from '@/components/providers/FeaturesProvider';
import { enumLabel } from '@/lib/locale/labels';
import { COVERAGE_DIVISIONS } from '@/lib/admin/divisions';

/** The title and the three views of the statistics area. Usage keeps its own page and its own flag. */
export function StatsShell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  const { t } = useLocale();
  const pathname = usePathname();
  const showUsage = useFeature('usage-tracking');
  const tabs = [
    ...(showUsage ? [{ href: '/admin/utilizacao', label: t('stats.tabUsage') }] : []),
    { href: '/admin/estatisticas/cobertura', label: t('stats.tabCoverage') },
    { href: '/admin/estatisticas/ranking', label: t('stats.tabRanking') },
  ];

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">{title}</h1>
      <p className="text-muted-foreground mb-6">{lead}</p>
      <nav aria-label={t('stats.title')} className="mb-8 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.href}
            asChild
            size="sm"
            variant={pathname === tab.href ? 'default' : 'outline'}
          >
            <Link href={tab.href} aria-current={pathname === tab.href ? 'page' : undefined}>
              {tab.label}
            </Link>
          </Button>
        ))}
      </nav>
      {children}
    </div>
  );
}

interface Option {
  id: string;
  name: string;
}

/** Choices for a format or focus filter, read from the public taxonomy endpoints. */
export function useFormatAndFocusOptions(): { formats: Option[]; focuses: Option[] } {
  const [formats, setFormats] = useState<Option[]>([]);
  const [focuses, setFocuses] = useState<Option[]>([]);
  useEffect(() => {
    fetch('/api/taxonomies/activity-formats')
      .then((response) => response.json())
      .then((data) => setFormats((data.activity_formats as Option[]) ?? []))
      .catch(() => undefined);
    fetch('/api/taxonomies/activity-focuses')
      .then((response) => response.json())
      .then((data) => setFocuses((data.activity_focuses as Option[]) ?? []))
      .catch(() => undefined);
  }, []);
  return { formats, focuses };
}

const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-sm md:h-10';

export function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const { t } = useLocale();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-bold">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}>
        <option value="">{t('common.all')}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function divisionOptions(t: (key: string) => string): Array<{ value: string; label: string }> {
  return COVERAGE_DIVISIONS.map((division) => ({ value: division, label: enumLabel(t as never, 'ageGroup', division) }));
}
