'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { useLocale } from '@/components/locale/LocaleProvider';

type Level = 'low' | 'medium' | 'high';

interface Finding {
  id: string;
  dimension: 'objectives' | 'challenges' | 'risks';
  kind: 'add' | 'remove' | 'change' | 'note';
  source: 'rule' | 'model';
  target: string;
  age_group: string | null;
  current_value: string | null;
  suggested_value: string | null;
  rationale: string;
  confidence: Level;
  severity: Level;
  status: 'pending' | 'accepted' | 'rejected';
  decision_reason: string | null;
  apply_note: string | null;
}

interface Proposal {
  id: string;
  activity_id: string;
  activity_name: string;
  summary: string | null;
  status: string;
  stale: boolean;
  findings: Finding[];
}

interface Summary {
  unreviewed: number;
  batch_size: number;
  findings: { pending: number; accepted: number; rejected: number };
  by_dimension: Record<string, { accepted: number; rejected: number; pending: number }>;
  proposals: Record<string, number>;
  last_run: { status: string; requested: number; completed: number; failed: number; error: string | null } | null;
  model_configured: boolean;
}

type Tab = 'open' | 'decided' | 'all';

const LEVEL_KEY = { low: 'review.levelLow', medium: 'review.levelMedium', high: 'review.levelHigh' } as const;
const DIMENSION_KEY = { objectives: 'review.dimObjectives', challenges: 'review.dimChallenges', risks: 'review.dimRisks' } as const;
const KIND_KEY = { add: 'review.kindAdd', remove: 'review.kindRemove', change: 'review.kindChange', note: 'review.kindNote' } as const;

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export default function ActivityReviewPage() {
  const { t } = useLocale();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [tab, setTab] = useState<Tab>('open');
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [starting, setStarting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const tabRef = useRef<Tab>('open');

  const loadSummary = useCallback(async () => {
    const response = await fetch('/api/admin/review/summary');
    if (response.status === 403) {
      setForbidden(true);
      return null;
    }
    if (!response.ok) return null;
    const body = (await response.json()) as { data: Summary };
    setSummary(body.data);
    return body.data;
  }, []);

  const loadProposals = useCallback(async (which: Tab, offset = 0) => {
    const response = await fetch(`/api/admin/review/proposals?status=${which}&offset=${offset}`);
    if (!response.ok) return;
    const body = (await response.json()) as { data: Proposal[]; pagination: { has_more: boolean; next_offset: number } };
    setProposals((current) => (offset === 0 ? body.data : [...current, ...body.data]));
    setNextOffset(body.pagination.has_more ? body.pagination.next_offset : null);
  }, []);

  useEffect(() => {
    tabRef.current = tab;
    void loadSummary();
    void loadProposals(tab);
  }, [tab, loadSummary, loadProposals]);

  const running = summary?.last_run?.status === 'running';

  // While a batch runs, refresh the counters and the queue every few seconds.
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => {
      void loadSummary();
      void loadProposals(tabRef.current);
    }, 5000);
    return () => clearInterval(timer);
  }, [running, loadSummary, loadProposals]);

  const startBatch = async () => {
    setStarting(true);
    setMessage(null);
    const response = await fetch('/api/admin/review/runs', { method: 'POST' });
    if (response.ok) {
      const body = (await response.json()) as { data: { started: boolean; requested?: number } };
      setMessage(body.data.started ? t('review.started', { count: body.data.requested ?? 0 }) : t('review.allReviewed'));
    } else {
      setMessage(await readError(response, t('review.error')));
    }
    setStarting(false);
    await loadSummary();
  };

  const importFile = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const body: unknown = JSON.parse(await file.text());
      const response = await fetch('/api/admin/review/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        const result = (await response.json()) as { data: { imported: number; skipped: unknown[] } };
        setMessage(t('review.importDone', { count: result.data.imported, skipped: result.data.skipped.length }));
      } else {
        setMessage(await readError(response, t('review.importError')));
      }
    } catch {
      setMessage(t('review.importError'));
    }
    input.value = '';
    await Promise.all([loadSummary(), loadProposals(tabRef.current)]);
  };

  const refreshChecks = async () => {
    setRefreshing(true);
    setMessage(null);
    try {
      const response = await fetch('/api/admin/review/refresh', { method: 'POST' });
      if (response.ok) {
        const result = (await response.json()) as { data: { added: number; reopened: number } };
        setMessage(t('review.refreshDone', { added: result.data.added, reopened: result.data.reopened }));
      } else {
        setMessage(await readError(response, t('review.refreshError')));
      }
    } catch {
      setMessage(t('review.refreshError'));
    }
    setRefreshing(false);
    await Promise.all([loadSummary(), loadProposals(tabRef.current)]);
  };

  const decide = async (finding: Finding, decision: 'accepted' | 'rejected', reason: string): Promise<string | null> => {
    const response = await fetch(`/api/admin/review/findings/${finding.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, reason: reason || null }),
    });
    if (!response.ok) return readError(response, t('review.error'));
    await Promise.all([loadSummary(), loadProposals(tabRef.current)]);
    return null;
  };

  if (forbidden) {
    return (
      <div className="container mx-auto px-4 py-8">
        <p>{t('review.forbidden')}</p>
      </div>
    );
  }

  const lastRun = summary?.last_run ?? null;
  const batch = Math.min(summary?.batch_size ?? 50, summary?.unreviewed ?? 0);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-2xl font-bold mb-2">{t('review.title')}</h1>
      <p className="text-muted-foreground mb-6">{t('review.lead')}</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Stat label={t('review.unreviewed')} value={summary?.unreviewed ?? 0} />
        <Stat label={t('review.openProposals')} value={summary?.findings.pending ?? 0} />
        <Stat label={t('review.accepted')} value={summary?.findings.accepted ?? 0} />
        <Stat label={t('review.rejected')} value={summary?.findings.rejected ?? 0} />
      </div>

      <div className="flex flex-col gap-3 mb-6">
        <Button
          type="button"
          className="min-h-11 self-start"
          disabled={starting || running || !summary || summary.unreviewed === 0 || !summary.model_configured}
          onClick={startBatch}
        >
          {starting ? t('review.starting') : t('review.nextBatch', { count: batch })}
        </Button>
        {summary && !summary.model_configured ? <p className="text-sm text-destructive">{t('review.noKey')}</p> : null}
        {summary && summary.unreviewed === 0 ? <p className="text-sm text-muted-foreground">{t('review.allReviewed')}</p> : null}
        {running && lastRun ? (
          <p role="status" className="text-sm">
            {t('review.running', { done: lastRun.completed + lastRun.failed, total: lastRun.requested })}
          </p>
        ) : null}
        {!running && lastRun?.status === 'done' ? (
          <p className="text-sm text-muted-foreground">{t('review.runDone', { done: lastRun.completed, failed: lastRun.failed })}</p>
        ) : null}
        {!running && lastRun?.status === 'failed' ? (
          <p className="text-sm text-destructive">{t('review.runFailed', { error: lastRun.error ?? '' })}</p>
        ) : null}
        <label className="text-sm flex flex-col gap-1 self-start">
          {t('review.importLabel')}
          <input type="file" accept="application/json,.json" className="text-sm" onChange={(event) => void importFile(event.target)} />
        </label>
        <Button type="button" variant="outline" className="min-h-11 self-start" disabled={refreshing} onClick={refreshChecks}>
          {t('review.refreshLabel')}
        </Button>
        {message ? <p className="text-sm">{message}</p> : null}
      </div>

      {summary && Object.keys(summary.by_dimension).length > 0 ? (
        <p className="text-sm text-muted-foreground mb-6">
          {t('review.byDimension')}:{' '}
          {(['objectives', 'challenges', 'risks'] as const)
            .filter((dimension) => summary.by_dimension[dimension])
            .map((dimension) => {
              const row = summary.by_dimension[dimension]!;
              return `${t(DIMENSION_KEY[dimension])} ${row.accepted}/${row.rejected}`;
            })
            .join(' · ')}
        </p>
      ) : null}

      <div role="tablist" className="flex gap-2 mb-4">
        {(['open', 'decided', 'all'] as const).map((value) => (
          <Button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            variant={tab === value ? 'default' : 'outline'}
            className="min-h-11"
            onClick={() => setTab(value)}
          >
            {t(value === 'open' ? 'review.tabOpen' : value === 'decided' ? 'review.tabDecided' : 'review.tabAll')}
          </Button>
        ))}
      </div>

      {proposals.length === 0 ? <p className="text-muted-foreground">{t('review.noProposals')}</p> : null}

      <ul className="space-y-4">
        {proposals.map((proposal) => (
          <ProposalCard key={proposal.id} proposal={proposal} decide={decide} />
        ))}
      </ul>

      {nextOffset !== null ? (
        <Button type="button" variant="outline" className="min-h-11 mt-4" onClick={() => loadProposals(tab, nextOffset)}>
          {t('review.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function ProposalCard({
  proposal,
  decide,
}: {
  proposal: Proposal;
  decide: (finding: Finding, decision: 'accepted' | 'rejected', reason: string) => Promise<string | null>;
}) {
  const { t } = useLocale();
  return (
    <li className="border rounded-md p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h2 className="font-bold text-lg">{proposal.activity_name}</h2>
        <Link className="text-primary underline text-sm" href={`/activities/${proposal.activity_id}`}>
          {t('review.openActivity')}
        </Link>
      </div>
      {proposal.summary ? <p className="text-sm text-muted-foreground mb-2">{proposal.summary}</p> : null}
      {proposal.status === 'failed' ? <p className="text-sm text-destructive mb-2">{t('review.statusFailed')}</p> : null}
      {proposal.stale ? <p className="text-sm text-destructive mb-2">{t('review.stale')}</p> : null}
      <ul className="space-y-3">
        {proposal.findings.map((finding) => (
          <FindingRow key={finding.id} finding={finding} stale={proposal.stale} decide={decide} />
        ))}
      </ul>
    </li>
  );
}

function FindingRow({
  finding,
  stale,
  decide,
}: {
  finding: Finding;
  stale: boolean;
  decide: (finding: Finding, decision: 'accepted' | 'rejected', reason: string) => Promise<string | null>;
}) {
  const { t } = useLocale();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionable = finding.status === 'pending' && finding.kind !== 'note';
  const acceptable = actionable && !stale;

  const run = async (decision: 'accepted' | 'rejected') => {
    setBusy(true);
    setError(await decide(finding, decision, decision === 'rejected' ? reason : ''));
    setBusy(false);
  };

  return (
    <li className="rounded-md bg-muted/40 p-3">
      <p className="text-sm font-bold">
        {t(DIMENSION_KEY[finding.dimension])} · {t(KIND_KEY[finding.kind])} {finding.target}
        {finding.age_group ? ` (${finding.age_group})` : ''}
      </p>
      <p className="text-xs text-muted-foreground mb-2">
        {finding.source === 'rule' ? t('review.sourceRule') : t('review.sourceModel')} · {t('review.confidence')}: {t(LEVEL_KEY[finding.confidence])} · {t('review.severity')}: {t(LEVEL_KEY[finding.severity])}
      </p>
      <p className="text-sm mb-2">{finding.rationale}</p>
      {finding.current_value || finding.suggested_value ? (
        <dl className="grid gap-2 text-sm mb-2 sm:grid-cols-2">
          {finding.current_value ? (
            <div>
              <dt className="font-bold">{t('review.current')}</dt>
              <dd className="whitespace-pre-wrap">{finding.current_value}</dd>
            </div>
          ) : null}
          {finding.suggested_value ? (
            <div>
              <dt className="font-bold">{t('review.suggested')}</dt>
              <dd className="whitespace-pre-wrap">{finding.suggested_value}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {finding.status !== 'pending' ? (
        <p className="text-sm font-bold">
          {finding.status === 'accepted' ? t('review.statusAccepted') : t('review.statusRejected')}
          {finding.decision_reason ? <span className="font-normal"> — {finding.decision_reason}</span> : null}
        </p>
      ) : null}
      {finding.apply_note ? <p className="text-sm text-destructive">{finding.apply_note}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      {actionable ? (
        rejecting ? (
          <div className="space-y-2 mt-2">
            <label className="text-sm font-bold block" htmlFor={`reason-${finding.id}`}>{t('review.reasonLabel')}</label>
            <Textarea id={`reason-${finding.id}`} value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} />
            <div className="flex gap-2">
              <Button type="button" className="min-h-11" disabled={busy} onClick={() => run('rejected')}>
                {t('review.confirmReject')}
              </Button>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setRejecting(false)}>
                {t('review.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-2">
            <Button type="button" className="min-h-11" disabled={busy || !acceptable} onClick={() => run('accepted')}>
              {t('review.accept')}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setRejecting(true)}>
              {t('review.reject')}
            </Button>
          </div>
        )
      ) : null}
    </li>
  );
}
