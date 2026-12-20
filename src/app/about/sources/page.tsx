'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DivisionPill } from '@/components/ui/DivisionPill';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/button';
import { BackControl } from '@/components/pwa/BackControl';
import { useLocale } from '@/components/locale/LocaleProvider';
import { enumLabel } from '@/lib/locale/labels';
import { formatNumber } from '@/lib/locale/format';
import type { ReferenceSiteSummary } from '@/lib/sources/reference-sites';

function useReferenceSites() {
  return useQuery({
    queryKey: ['reference-sites'],
    queryFn: async (): Promise<ReferenceSiteSummary[]> => {
      const response = await fetch('/api/sources');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as { sites?: ReferenceSiteSummary[] };
      return body.sites ?? [];
    },
    staleTime: 10 * 60 * 1000,
  });
}

function SiteCard({ site }: { site: ReferenceSiteSummary }) {
  const { t, locale } = useLocale();
  const base = `sources.sites.${site.key}`;
  const note = t(`${base}.note`);
  const hasNote = !note.startsWith('sources.');

  return (
    <Card id={`site-${site.key}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-xl">
          <a href={site.url} target="_blank" rel="noopener noreferrer" className="link-emphasis">
            {t(`${base}.name`)} ↗
          </a>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {t(`sources.language.${site.language}`)} ·{' '}
          {t('sources.activityCount', { count: formatNumber(site.activityCount, locale) })}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="leading-relaxed">{t(`${base}.description`)}</p>
        {hasNote && <p className="text-sm leading-relaxed text-muted-foreground">{note}</p>}

        {site.ageGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold">{t('sources.divisions')}</span>
            {site.ageGroups.map((group) => (
              <DivisionPill key={group} ageGroup={group} code={enumLabel(t, 'ageGroup', group)} labelOnly className="px-2.5 py-0.5 text-xs" />
            ))}
          </div>
        )}
        {site.formats.length > 0 && (
          <p className="text-sm">
            <span className="font-bold">{t('sources.formats')}</span> {site.formats.join(', ')}
          </p>
        )}
        <p className="text-sm">
          <span className="font-bold">
            {site.attributionRequired ? t('sources.attribution') : t('sources.licence')}
          </span>{' '}
          {t(`${base}.licence`)}
        </p>
      </CardContent>
    </Card>
  );
}

/** The websites the catalogue's activities come from, one card per site, so leaders can explore further. */
export default function SourcesPage() {
  const { t } = useLocale();
  const { data: sites, isLoading, isError, refetch } = useReferenceSites();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <BackControl fallbackHref="/about" label={t('back.about')} />
      <header className="mb-8 mt-4">
        <h1 className="text-3xl font-bold mb-4">{t('sources.title')}</h1>
        <p className="text-lg text-muted-foreground">{t('sources.lead')}</p>
      </header>

      {isLoading && (
        <div className="flex justify-center py-12" aria-live="polite">
          <LoadingSpinner size="lg" />
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      )}

      {isError && (
        <div className="space-y-3" role="alert">
          <p>{t('sources.loadError')}</p>
          <Button variant="outline" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      {sites && (
        <div className="space-y-5">
          {sites.map((site) => (
            <SiteCard key={site.key} site={site} />
          ))}
          <p className="pt-2 text-sm leading-relaxed text-muted-foreground">{t('sources.footnote')}</p>
        </div>
      )}
    </div>
  );
}
