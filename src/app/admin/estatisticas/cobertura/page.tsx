'use client';

import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/locale/LocaleProvider';
import { enumLabel } from '@/lib/locale/labels';
import type { CoverageResult, CoverageRow, Tally } from '@/lib/admin/coverage';
import { FilterSelect, StatsShell, divisionOptions, useFormatAndFocusOptions } from '@/components/features/admin/StatsShell';

type Lens = 'catalogue' | 'programs';

function count(row: CoverageRow, lens: Lens): number {
  return lens === 'catalogue' ? row.catalogue_count : row.programs_count;
}

export default function CoveragePage() {
  const { t } = useLocale();
  const { formats, focuses } = useFormatAndFocusOptions();
  const [division, setDivision] = useState('');
  const [area, setArea] = useState('');
  const [formatId, setFormatId] = useState('');
  const [focusId, setFocusId] = useState('');
  const [lens, setLens] = useState<Lens>('catalogue');
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [result, setResult] = useState<CoverageResult | null>(null);
  const [failed, setFailed] = useState(false);
  // The area list comes from an unfiltered load, so choosing an area does not empty the menu.
  const [areaOptions, setAreaOptions] = useState<Array<{ value: string; label: string }>>([]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (division) params.set('division', division);
    if (area) params.set('area', area);
    if (formatId) params.set('format_id', formatId);
    if (focusId) params.set('focus_id', focusId);
    return params.toString();
  }, [division, area, formatId, focusId]);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetch(`/api/admin/coverage${query ? `?${query}` : ''}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('coverage');
        return (await response.json()) as { data: CoverageResult };
      })
      .then(({ data }) => {
        if (cancelled) return;
        setResult(data);
        if (!area) setAreaOptions(data.areas.map((item) => ({ value: item.code, label: `${item.code} ${item.name}` })));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [query, area]);

  const tallyText = (value: Tally) => t('stats.areaTotals', { covered: value.covered, pairs: value.pairs });

  return (
    <StatsShell title={t('stats.coverageTitle')} lead={t('stats.coverageLead')}>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect id="cov-division" label={t('stats.filterDivision')} value={division} onChange={setDivision} options={divisionOptions(t)} />
        <FilterSelect id="cov-area" label={t('stats.filterArea')} value={area} onChange={setArea} options={areaOptions} />
        <FilterSelect id="cov-format" label={t('stats.filterFormat')} value={formatId} onChange={setFormatId} options={formats.map((item) => ({ value: item.id, label: item.name }))} />
        <FilterSelect id="cov-focus" label={t('stats.filterFocus')} value={focusId} onChange={setFocusId} options={focuses.map((item) => ({ value: item.id, label: item.name }))} />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div role="group" aria-label={t('stats.lensLabel')} className="flex gap-2">
          {(['catalogue', 'programs'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={lens === value ? 'default' : 'outline'}
              aria-pressed={lens === value}
              onClick={() => setLens(value)}
            >
              {value === 'catalogue' ? t('stats.lensCatalogue') : t('stats.lensPrograms')}
            </Button>
          ))}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
          <input type="checkbox" className="size-5 md:size-4" checked={onlyGaps} onChange={(event) => setOnlyGaps(event.target.checked)} />
          {t('stats.onlyGaps')}
        </label>
        <Button asChild variant="outline" size="sm">
          <a href={`/api/admin/coverage/export${query ? `?${query}` : ''}`}>{t('stats.exportExcel')}</a>
        </Button>
      </div>
      <p className="mb-6 text-sm text-muted-foreground">{lens === 'catalogue' ? t('stats.lensCatalogueHelp') : t('stats.lensProgramsHelp')}</p>

      {failed ? (
        <p role="alert" className="text-destructive">{t('stats.error')}</p>
      ) : !result ? (
        <p role="status" className="text-muted-foreground">{t('stats.loading')}</p>
      ) : result.empty ? (
        <p role="status">{t('stats.emptyCatalogue')}</p>
      ) : (
        <>
          <p role="status" className="mb-2 font-bold">
            {t('stats.totalsLine', { covered: result.totals.covered, pairs: result.totals.pairs, share: result.totals.share, uncovered: result.totals.uncovered })}
          </p>
          <ul className="mb-8 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            {Object.entries(result.by_division).map(([key, value]) => (
              <li key={key}>
                {enumLabel(t, 'ageGroup', key)}: {tallyText(value!)}
              </li>
            ))}
          </ul>

          {result.totals.pairs === 0 ? (
            <p>{t('stats.noPairs')}</p>
          ) : (
            <div className="space-y-4">
              {result.areas.map((areaItem) => {
                const objectives = areaItem.objectives
                  .map((objective) => ({
                    ...objective,
                    goals: onlyGaps ? objective.goals.filter((goal) => goal.rows.some((row) => count(row, lens) === 0)) : objective.goals,
                  }))
                  .filter((objective) => objective.goals.length > 0);
                if (onlyGaps && objectives.length === 0) return null;
                return (
                  <details key={areaItem.code} open={onlyGaps || Boolean(area)} className="rounded-md border p-4">
                    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 font-bold">
                      <span>
                        {areaItem.code} {areaItem.name}
                      </span>
                      <span className="text-sm font-normal text-muted-foreground">
                        {tallyText(areaItem.totals)} ({areaItem.totals.share} %)
                      </span>
                    </summary>
                    <div className="mt-4 space-y-5">
                      {objectives.map((objective) => (
                        <section key={`${areaItem.code}-${objective.code}`}>
                          <h2 className="text-base font-bold text-primary">
                            {objective.code} {objective.title}
                          </h2>
                          <ul className="mt-2 divide-y">
                            {objective.goals.map((goal) => (
                              <li key={goal.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                <span className="min-w-0 flex-1 text-sm">
                                  <span className="font-bold">{goal.code}</span> {goal.title}
                                </span>
                                <span className="flex flex-wrap gap-2">
                                  {goal.rows.map((row) => {
                                    const value = count(row, lens);
                                    return (
                                      <Badge key={row.division} variant={value === 0 ? 'destructive' : 'secondary'}>
                                        {enumLabel(t, 'ageGroup', row.division).replace(/ \(.*\)$/, '')}: {value}
                                      </Badge>
                                    );
                                  })}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  </details>
                );
              })}
              {onlyGaps && result.areas.every((areaItem) => areaItem.objectives.every((objective) => objective.goals.every((goal) => goal.rows.every((row) => count(row, lens) > 0)))) ? (
                <p>{t('stats.noGaps')}</p>
              ) : null}
            </div>
          )}

          <section className="mt-10">
            <h2 className="mb-3 text-xl font-bold">{t('stats.challengesTitle')}</h2>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('stats.challengesTitle')}>
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead>
                  <tr className="border-b">
                    <th scope="col" className="py-2 pr-3">{t('stats.colCode')}</th>
                    <th scope="col" className="py-2 pr-3">{t('stats.colChallenge')}</th>
                    <th scope="col" className="py-2 pr-3">{t('stats.colDivision')}</th>
                    <th scope="col" className="py-2 pr-3">{lens === 'catalogue' ? t('stats.colCatalogue') : t('stats.colPrograms')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.challenges
                    .filter((challenge) => !onlyGaps || (lens === 'catalogue' ? challenge.catalogue_count : challenge.programs_count) === 0)
                    .map((challenge) => {
                      const value = lens === 'catalogue' ? challenge.catalogue_count : challenge.programs_count;
                      return (
                        <tr key={challenge.code} className="border-b align-top">
                          <td className="py-2 pr-3 font-bold">{challenge.code}</td>
                          <td className="py-2 pr-3">
                            {challenge.title}
                            {challenge.integration ? (
                              <Badge variant="outline" className="ml-2">{t('stats.integrationMark')}</Badge>
                            ) : null}
                          </td>
                          <td className="py-2 pr-3">{enumLabel(t, 'ageGroup', challenge.division)}</td>
                          <td className="py-2 pr-3">
                            <Badge variant={value === 0 ? 'destructive' : 'secondary'}>{value}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </StatsShell>
  );
}
