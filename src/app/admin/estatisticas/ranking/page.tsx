'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '@/components/locale/LocaleProvider';
import type { RankedActivity, RankingPeriod, RankingResult } from '@/lib/admin/ranking';
import { FilterSelect, StatsShell, divisionOptions, useFormatAndFocusOptions } from '@/components/features/admin/StatsShell';

const PERIODS: RankingPeriod[] = ['all', '30d', '90d', '365d'];

function RankTable({ title, rows, emptyText }: { title: string; rows: RankedActivity[]; emptyText: string }) {
  const { t } = useLocale();
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full min-w-[22rem] text-left text-sm">
            <thead>
              <tr className="border-b">
                <th scope="col" className="py-2 pr-3">{t('stats.colActivity')}</th>
                <th scope="col" className="py-2 pr-3 text-right">{t('stats.colProgramsCount')}</th>
                <th scope="col" className="py-2 text-right">{t('stats.colLeaders')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b align-top">
                  <td className="py-2 pr-3">
                    {row.name}
                    {row.external_id ? <span className="ml-2 text-muted-foreground">{row.external_id}</span> : null}
                  </td>
                  <td className="py-2 pr-3 text-right">{row.programs}</td>
                  <td className="py-2 text-right">{row.leaders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function RankingPage() {
  const { t } = useLocale();
  const { formats, focuses } = useFormatAndFocusOptions();
  const [period, setPeriod] = useState<RankingPeriod>('all');
  const [division, setDivision] = useState('');
  const [formatId, setFormatId] = useState('');
  const [focusId, setFocusId] = useState('');
  const [result, setResult] = useState<RankingResult | null>(null);
  const [failed, setFailed] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams({ period });
    if (division) params.set('division', division);
    if (formatId) params.set('format_id', formatId);
    if (focusId) params.set('focus_id', focusId);
    return params.toString();
  }, [period, division, formatId, focusId]);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetch(`/api/admin/ranking?${query}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('ranking');
        return (await response.json()) as { data: RankingResult };
      })
      .then(({ data }) => {
        if (!cancelled) setResult(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const periodLabel = (value: RankingPeriod) => t(`stats.period${value === 'all' ? 'All' : value}`);

  return (
    <StatsShell title={t('stats.rankingTitle')} lead={t('stats.rankingLead')}>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelectPeriod value={period} onChange={setPeriod} label={t('stats.filterPeriod')} labelFor={periodLabel} />
        <FilterSelect id="rank-division" label={t('stats.filterDivision')} value={division} onChange={setDivision} options={divisionOptions(t)} />
        <FilterSelect id="rank-format" label={t('stats.filterFormat')} value={formatId} onChange={setFormatId} options={formats.map((item) => ({ value: item.id, label: item.name }))} />
        <FilterSelect id="rank-focus" label={t('stats.filterFocus')} value={focusId} onChange={setFocusId} options={focuses.map((item) => ({ value: item.id, label: item.name }))} />
      </div>
      <p className="mb-8 text-sm text-muted-foreground">{t('stats.rankingNote')}</p>

      {failed ? (
        <p role="alert" className="text-destructive">{t('stats.error')}</p>
      ) : !result ? (
        <p role="status" className="text-muted-foreground">{t('stats.loading')}</p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-2">
          <RankTable title={t('stats.mostUsed')} rows={result.most_used} emptyText={t('stats.rankingEmpty')} />
          <RankTable title={t('stats.leastUsed')} rows={result.least_used} emptyText={t('stats.rankingEmpty')} />
        </div>
      )}
    </StatsShell>
  );
}

function FilterSelectPeriod({
  value,
  onChange,
  label,
  labelFor,
}: {
  value: RankingPeriod;
  onChange: (value: RankingPeriod) => void;
  label: string;
  labelFor: (value: RankingPeriod) => string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor="rank-period" className="block text-sm font-bold">
        {label}
      </label>
      <select
        id="rank-period"
        value={value}
        onChange={(event) => onChange(event.target.value as RankingPeriod)}
        className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm md:h-10"
      >
        {PERIODS.map((period) => (
          <option key={period} value={period}>
            {labelFor(period)}
          </option>
        ))}
      </select>
    </div>
  );
}
