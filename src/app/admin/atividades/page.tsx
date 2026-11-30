'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocale } from '@/components/locale/LocaleProvider';
import { ADMIN_ACTIVITIES_PAGE_SIZE, parseAdminActivityStatus, type AdminActivityStatus } from '@/lib/activities/admin-list';
import type { ImageReplaceResult } from '@/lib/activities/image-files';

interface AdminActivity {
  id: string;
  name: string;
  is_approved: boolean;
  external_id: string | null;
}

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
  const [loadError, setLoadError] = useState(false);
  const [imageMessage, setImageMessage] = useState<string | null>(null);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(typed.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ status, offset: String(offset), limit: String(ADMIN_ACTIVITIES_PAGE_SIZE) });
    if (query) params.set('q', query);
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
  }, [status, query, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  const chooseStatus = (next: AdminActivityStatus) => {
    setStatus(next);
    setOffset(0);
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

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + activities.length, total);
  const statusOptions: Array<[AdminActivityStatus, string]> = [
    ['all', t('common.all')],
    ['published', t('admin.statusPublished')],
    ['pending', t('admin.statusPending')],
  ];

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

      {loadError ? (
        <p role="alert" className="mb-4 text-destructive">{t('admin.listError')}</p>
      ) : (
        <p role="status" className="mb-3 text-sm text-muted-foreground">
          {total === 0 ? t('admin.noActivities') : t('admin.range', { from, to, total })}
        </p>
      )}

      <ul className="space-y-3">
        {activities.map((activity) => (
          <li key={activity.id} className="border rounded-md p-3 flex justify-between items-center gap-3">
            <div className="min-w-0">
              <Link href={`/admin/atividades/${activity.id}`} className="inline-flex min-h-11 items-center font-bold underline md:min-h-6">
                {activity.name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant={activity.is_approved ? 'default' : 'outline'}>
                  {activity.is_approved ? t('admin.published') : t('admin.pendingStatus')}
                </Badge>
                {activity.external_id ? <span>{activity.external_id}</span> : null}
              </div>
            </div>
            <Button
              variant="outline"
              className="shrink-0 min-h-11 md:min-h-10"
              onClick={async () => {
                await fetch(`/api/admin/activities/${activity.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ is_approved: !activity.is_approved }),
                });
                void load();
              }}
            >
              {activity.is_approved ? t('admin.unpublish') : t('admin.approve')}
            </Button>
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
    </div>
  );
}
