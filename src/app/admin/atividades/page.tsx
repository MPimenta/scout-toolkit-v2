'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useLocale } from '@/components/locale/LocaleProvider';
import { enumLabel } from '@/lib/locale/labels';
import { ADMIN_ACTIVITIES_PAGE_SIZE, parseAdminActivityStatus, type AdminActivityStatus } from '@/lib/activities/admin-list';
import { AGE_GROUP_VALUES } from '@/lib/activities/category-values';
import { MISSING_ITEMS, type Dependency, type MissingItem } from '@/lib/admin/activity-types';
import type { ImageReplaceResult } from '@/lib/activities/image-files';

interface AdminActivity {
  id: string;
  name: string;
  is_approved: boolean;
  external_id: string | null;
  missing: MissingItem[];
}

interface Option {
  id: string;
  name: string;
}

const MISSING_KEY: Record<MissingItem, string> = {
  image: 'admin.missingImage',
  objectives: 'admin.missingObjectives',
  format: 'admin.missingFormat',
  focus: 'admin.missingFocus',
  risk: 'admin.missingRisk',
};

const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-sm md:h-10';

export default function AdminActivitiesPage() {
  return (
    <Suspense fallback={null}>
      <AdminActivities />
    </Suspense>
  );
}

function AdminActivities() {
  const { t } = useLocale();
  const searchParams = useSearchParams();
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<AdminActivityStatus>(parseAdminActivityStatus(searchParams.get('status')));
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [formatId, setFormatId] = useState('');
  const [focusId, setFocusId] = useState('');
  const [division, setDivision] = useState('');
  const [missing, setMissing] = useState('');
  const [formats, setFormats] = useState<Option[]>([]);
  const [focuses, setFocuses] = useState<Option[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [imageMessage, setImageMessage] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // A delete waits for the admin to confirm; `deps` holds what depends on a single activity.
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[]; name?: string; deps?: Dependency } | null>(null);
  const [blockers, setBlockers] = useState<Array<{ name: string; programs: number }>>([]);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(typed.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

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

  const load = useCallback(async () => {
    const params = new URLSearchParams({ status, offset: String(offset), limit: String(ADMIN_ACTIVITIES_PAGE_SIZE) });
    if (query) params.set('q', query);
    if (formatId) params.set('format_id', formatId);
    if (focusId) params.set('focus_id', focusId);
    if (division) params.set('division', division);
    if (missing) params.set('missing', missing);
    try {
      const response = await fetch(`/api/admin/activities?${params.toString()}`);
      if (!response.ok) throw new Error('list');
      const data = (await response.json()) as { activities?: AdminActivity[]; total?: number };
      setActivities(data.activities ?? []);
      setTotal(data.total ?? 0);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [status, query, offset, formatId, focusId, division, missing]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setOffset(0);
    setSelected(new Set());
  };

  const chooseStatus = (next: AdminActivityStatus) => {
    setStatus(next);
    setOffset(0);
    setSelected(new Set());
  };

  const uploadImages = async (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;
    let replaced = 0;
    let skipped = 0;
    try {
      for (let index = 0; index < files.length; index += 1) {
        setImageMessage(`${index}/${files.length}`);
        const body = new FormData();
        body.append('file', files[index]!);
        const response = await fetch('/api/admin/activities/images', { method: 'POST', body });
        if (!response.ok) throw new Error('upload');
        const result = (await response.json()) as { data: { results: ImageReplaceResult[] } };
        for (const item of result.data.results) {
          if (item.status === 'replaced') replaced += 1;
          else skipped += 1;
        }
      }
      setImageMessage(t('admin.imagesDone', { replaced, skipped }));
    } catch {
      setImageMessage(`${t('admin.imagesError')} (${replaced}/${files.length})`);
    }
  };

  const bulk = async (action: 'approve' | 'unapprove' | 'delete', ids: string[]) => {
    setMessage(null);
    setBlockers([]);
    const response = await fetch('/api/admin/activities/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ids }),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { error?: { details?: { blockers?: Array<{ name: string; programs: number }> } } };
      setBlockers(body.error?.details?.blockers ?? []);
      return;
    }
    if (!response.ok) {
      setMessage(t('admin.bulkError'));
      return;
    }
    const body = (await response.json()) as { data: { affected: number } };
    setMessage(t('admin.bulkDone', { count: body.data.affected }));
    setSelected(new Set());
    await load();
  };

  const askDelete = async (activity: AdminActivity) => {
    setBlockers([]);
    let deps: Dependency | undefined;
    try {
      const response = await fetch(`/api/admin/activities/${activity.id}/dependencies`);
      if (response.ok) deps = ((await response.json()) as { data: Dependency }).data;
    } catch {
      deps = undefined;
    }
    setConfirmDelete({ ids: [activity.id], name: activity.name, deps });
  };

  const duplicate = async (activity: AdminActivity) => {
    setMessage(null);
    const response = await fetch(`/api/admin/activities/${activity.id}/duplicate`, { method: 'POST' });
    if (!response.ok) {
      setMessage(t('admin.bulkError'));
      return;
    }
    const body = (await response.json()) as { data: { name: string } };
    setMessage(t('admin.duplicated', { name: body.data.name }));
    await load();
  };

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allOnPage = activities.length > 0 && activities.every((activity) => selected.has(activity.id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(activities.map((activity) => activity.id)));

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + activities.length, total);
  const statusOptions: Array<[AdminActivityStatus, string]> = [
    ['all', t('common.all')],
    ['published', t('admin.statusPublished')],
    ['pending', t('admin.statusPending')],
  ];
  const selectedIds = useMemo(() => [...selected], [selected]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{t('admin.activities')}</h1>
        <Button asChild>
          <Link href="/admin/atividades/nova">{t('admin.newActivity')}</Link>
        </Button>
      </div>
      <div className="mb-6 text-sm">
        <label className="block">
          <span className="block mb-1">{t('admin.imagesLabel')}</span>
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => void uploadImages(event.target)}
          />
        </label>
        {imageMessage ? <p role="status" className="mt-2 text-muted-foreground">{imageMessage}</p> : null}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block flex-1 text-sm">
          <span className="block mb-1">{t('admin.searchActivities')}</span>
          <Input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <div role="group" aria-label={t('admin.statusFilter')} className="flex flex-wrap gap-2">
          {statusOptions.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={status === value ? 'default' : 'outline'}
              aria-pressed={status === value}
              className="min-h-11 md:min-h-8"
              onClick={() => chooseStatus(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="block mb-1 font-bold">{t('admin.filterFormat')}</span>
          <select className={selectClass} value={formatId} onChange={(event) => filtered(setFormatId)(event.target.value)}>
            <option value="">{t('common.all')}</option>
            {formats.map((option) => (
              <option key={option.id} value={option.id}>{option.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="block mb-1 font-bold">{t('admin.filterFocus')}</span>
          <select className={selectClass} value={focusId} onChange={(event) => filtered(setFocusId)(event.target.value)}>
            <option value="">{t('common.all')}</option>
            {focuses.map((option) => (
              <option key={option.id} value={option.id}>{option.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="block mb-1 font-bold">{t('admin.filterDivision')}</span>
          <select className={selectClass} value={division} onChange={(event) => filtered(setDivision)(event.target.value)}>
            <option value="">{t('common.all')}</option>
            {AGE_GROUP_VALUES.map((value) => (
              <option key={value} value={value}>{enumLabel(t, 'ageGroup', value)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="block mb-1 font-bold">{t('admin.filterMissing')}</span>
          <select className={selectClass} value={missing} onChange={(event) => filtered(setMissing)(event.target.value)}>
            <option value="">{t('common.all')}</option>
            {MISSING_ITEMS.map((item) => (
              <option key={item} value={item}>{t(MISSING_KEY[item])}</option>
            ))}
          </select>
        </label>
      </div>

      {loadError ? (
        <p role="alert" className="mb-4 text-destructive">{t('admin.listError')}</p>
      ) : (
        <p role="status" className="mb-3 text-sm text-muted-foreground">
          {total === 0 ? t('admin.noActivities') : t('admin.range', { from, to, total })}
        </p>
      )}
      {message ? <p role="status" className="mb-3 font-bold">{message}</p> : null}
      {blockers.length > 0 ? (
        <div role="alert" className="mb-4 rounded-md border border-destructive p-4 text-destructive">
          <p className="font-bold">{t('admin.blockedTitle')}</p>
          <p>{t('admin.blockedBody')}</p>
          <ul className="mt-2 list-disc pl-5">
            {blockers.map((blocker) => (
              <li key={blocker.name}>{t('admin.blockedItem', { name: blocker.name, programs: blocker.programs })}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
          <input type="checkbox" className="size-5 md:size-4" checked={allOnPage} onChange={toggleAll} />
          {t('admin.selectPage')}
        </label>
        {selectedIds.length > 0 ? (
          <>
            <span className="text-sm font-bold">{t('admin.selectedCount', { count: selectedIds.length })}</span>
            <Button variant="outline" size="sm" onClick={() => void bulk('approve', selectedIds)}>{t('admin.bulkApprove')}</Button>
            <Button variant="outline" size="sm" onClick={() => void bulk('unapprove', selectedIds)}>{t('admin.bulkUnpublish')}</Button>
            <Button variant="destructive" size="sm" onClick={() => setConfirmDelete({ ids: selectedIds })}>{t('admin.bulkDelete')}</Button>
          </>
        ) : null}
      </div>

      <ul className="space-y-3">
        {activities.map((activity) => (
          <li key={activity.id} className="border rounded-md p-3 flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 items-center">
              <input
                type="checkbox"
                className="size-5 md:size-4"
                checked={selected.has(activity.id)}
                onChange={() => toggle(activity.id)}
                aria-label={t('admin.selectRow', { name: activity.name })}
              />
            </label>
            <div className="min-w-0 flex-1 basis-40">
              <Link href={`/admin/atividades/${activity.id}`} className="inline-flex min-h-11 items-center font-bold underline md:min-h-6">
                {activity.name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={activity.is_approved ? 'default' : 'outline'}>
                  {activity.is_approved ? t('admin.published') : t('admin.pendingStatus')}
                </Badge>
                {activity.external_id ? <span>{activity.external_id}</span> : null}
                <span>
                  {activity.missing.length === 0
                    ? t('admin.complete')
                    : t('admin.missingLabel', { items: activity.missing.map((item) => t(MISSING_KEY[item])).join(', ') })}
                </span>
              </div>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
              <Button variant="outline" className="min-h-11 md:min-h-10" onClick={() => void duplicate(activity)}>
                {t('admin.duplicate')}
              </Button>
              <Button
                variant="outline"
                className="min-h-11 md:min-h-10"
                onClick={() => void bulk(activity.is_approved ? 'unapprove' : 'approve', [activity.id])}
              >
                {activity.is_approved ? t('admin.unpublish') : t('admin.approve')}
              </Button>
              <Button variant="destructive" className="min-h-11 md:min-h-10" onClick={() => void askDelete(activity)}>
                {t('admin.bulkDelete')}
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {total > ADMIN_ACTIVITIES_PAGE_SIZE ? (
        <nav aria-label={t('admin.activities')} className="mt-6 flex items-center justify-between gap-3">
          <Button variant="outline" disabled={offset === 0} className="min-h-11 md:min-h-10" onClick={() => setOffset(Math.max(0, offset - ADMIN_ACTIVITIES_PAGE_SIZE))}>
            {t('common.previous')}
          </Button>
          <span className="text-sm text-muted-foreground">{t('admin.range', { from, to, total })}</span>
          <Button variant="outline" disabled={to >= total} className="min-h-11 md:min-h-10" onClick={() => setOffset(offset + ADMIN_ACTIVITIES_PAGE_SIZE)}>
            {t('common.next')}
          </Button>
        </nav>
      ) : null}

      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => (open ? undefined : setConfirmDelete(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDelete?.name
                ? t('admin.deleteOneTitle', { name: confirmDelete.name })
                : t('admin.deleteTitle', { count: confirmDelete?.ids.length ?? 0 })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.deps
                ? t('admin.deleteDependencies', {
                    programs: confirmDelete.deps.programs,
                    reviews: confirmDelete.deps.reviews,
                    suggestions: confirmDelete.deps.suggestions,
                  })
                : t('admin.deleteBody')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const ids = confirmDelete?.ids ?? [];
                setConfirmDelete(null);
                void bulk('delete', ids);
              }}
            >
              {t('admin.deleteConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
