'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLocale } from '@/components/locale/LocaleProvider';
import { useFeature } from '@/components/providers/FeaturesProvider';

interface AdminStats {
  activities: number;
  pending_activities: number;
  users: number;
  public_programs: number;
  pending_suggestions: number;
  pending_reports: number;
}

const EMPTY_STATS: AdminStats = {
  activities: 0,
  pending_activities: 0,
  users: 0,
  public_programs: 0,
  pending_suggestions: 0,
  pending_reports: 0,
};

export default function AdminPage() {
  const { t } = useLocale();
  const showPublicPrograms = useFeature('public-programs');
  const showSuggestions = useFeature('edit-suggestions');
  const showReports = useFeature('issue-reports');
  const showTaxonomies = useFeature('admin-taxonomies');
  const showUsage = useFeature('usage-tracking');
  const showReview = useFeature('activity-review');
  const [stats, setStats] = useState<AdminStats>(EMPTY_STATS);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/stats')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('stats');
        }
        return response.json() as Promise<AdminStats>;
      })
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        if (!cancelled) setError(t('admin.statsError'));
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">{t('admin.title')}</h1>
      <p className="text-muted-foreground mb-8">
        {t('admin.lead')}
      </p>

      {error ? <p className="text-destructive mb-6">{error}</p> : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <StatCard title={t('admin.activities')} value={stats.activities} href="/admin/atividades" />
        <StatCard title={t('admin.pending')} value={stats.pending_activities} href="/admin/atividades?status=pending" />
        <StatCard title={t('admin.users')} value={stats.users} href="/admin/utilizadores" />
        {showPublicPrograms && <StatCard title={t('nav.publicPrograms')} value={stats.public_programs} />}
        {showSuggestions && <StatCard title={t('admin.suggestions')} value={stats.pending_suggestions} />}
        {showReports && <StatCard title={t('admin.openReports')} value={stats.pending_reports} />}
      </div>

      <nav aria-label={t('admin.title')} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <NavGroup title={t('admin.groupCatalogue')}>
          <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/atividades">
            {t('admin.activities')}
          </Link>
          {showTaxonomies && (
            <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/taxonomias">
              {t('admin.taxonomies')}
            </Link>
          )}
          {showReview && (
            <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/revisoes">
              {t('review.title')}
            </Link>
          )}
        </NavGroup>
        {(showSuggestions || showReports) && (
          <NavGroup title={t('admin.groupCommunity')}>
            {showSuggestions && (
              <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/sugestoes">
                {t('admin.suggestions')}
              </Link>
            )}
            {showReports && (
              <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/reportes">
                {t('admin.reports')}
              </Link>
            )}
          </NavGroup>
        )}
        <NavGroup title={t('admin.groupStats')}>
          <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/estatisticas/cobertura">
            {t('stats.tabCoverage')}
          </Link>
          <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/estatisticas/ranking">
            {t('stats.tabRanking')}
          </Link>
          {showUsage && (
            <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/utilizacao">
              {t('usageAnalytics.title')}
            </Link>
          )}
        </NavGroup>
        <NavGroup title={t('admin.groupPlatform')}>
          <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/notas-de-versao">
            {t('releaseNotes.title')}
          </Link>
        </NavGroup>
        <NavGroup title={t('admin.users')}>
          <Link className="inline-flex min-h-11 items-center text-primary underline md:min-h-6" href="/admin/utilizadores">
            {t('admin.users')}
          </Link>
        </NavGroup>
      </nav>
    </div>
  );
}

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold mb-2">{title}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function StatCard({ title, value, href }: { title: string; value: number; href?: string }) {
  const card = (
    <Card className={href ? 'transition-colors group-hover:border-primary' : undefined}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
  if (!href) return card;
  return (
    <Link href={href} className="group block rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {card}
    </Link>
  );
}
