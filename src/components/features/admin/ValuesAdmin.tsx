'use client';

import { useCallback, useEffect, useState } from 'react';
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
import type { ValueKind, ValueUsage } from '@/lib/admin/taxonomy-types';

/** Formats or focuses: the reference-sheet values are read-only, an admin's own values can be renamed and deleted (after moving their activities). */
export function ValuesAdmin({ kind }: { kind: ValueKind }) {
  const { t } = useLocale();
  const [items, setItems] = useState<ValueUsage[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; description: string } | null>(null);
  const [deleting, setDeleting] = useState<ValueUsage | null>(null);
  const [target, setTarget] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/taxonomies/${kind}`);
      if (!response.ok) throw new Error('values');
      setItems(((await response.json()) as { items: ValueUsage[] }).items);
    } catch {
      setFailed(true);
    }
  }, [kind]);

  useEffect(() => {
    setMessage(null);
    setFailed(false);
    void load();
  }, [load]);

  const save = async (body: Record<string, unknown>, method: 'POST' | 'PATCH') => {
    setMessage(null);
    const response = await fetch(`/api/admin/taxonomies/${kind}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      setMessage(t('admin.valueError'));
      return false;
    }
    setMessage(t('admin.valueSaved'));
    await load();
    return true;
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const query = deleting.usage > 0 ? `&move_to=${encodeURIComponent(target)}` : '';
    const response = await fetch(`/api/admin/taxonomies/${kind}?id=${deleting.id}${query}`, { method: 'DELETE' });
    setDeleting(null);
    if (!response.ok) {
      setMessage(t('admin.valueError'));
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { moved?: number };
    setMessage(t('admin.valueDeleted', { moved: body.moved ?? 0 }));
    await load();
  };

  const targets = items.filter((item) => item.id !== deleting?.id);

  return (
    <div>
      <form
        className="mb-6 flex flex-col gap-2 md:flex-row md:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const ok = await save({ name: String(data.get('name') ?? ''), description: String(data.get('description') ?? '') || null }, 'POST');
          if (ok) form.reset();
        }}
      >
        <label className="flex-1 text-sm">
          <span className="mb-1 block font-bold">{t('admin.fName')}</span>
          <Input name="name" required maxLength={80} />
        </label>
        <label className="flex-1 text-sm">
          <span className="mb-1 block font-bold">{t('admin.valueDescription')}</span>
          <Input name="description" maxLength={300} />
        </label>
        <Button type="submit">{t('admin.valueAdd')}</Button>
      </form>

      {message ? <p role="status" className="mb-3 font-bold">{message}</p> : null}
      {failed ? <p role="alert" className="mb-3 text-destructive">{t('admin.valueError')}</p> : null}

      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-md border p-3">
            {editing?.id === item.id ? (
              <form
                className="flex flex-col gap-2 md:flex-row md:items-end"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const ok = await save({ id: item.id, name: editing.name, description: editing.description || null }, 'PATCH');
                  if (ok) setEditing(null);
                }}
              >
                <label className="flex-1 text-sm">
                  <span className="mb-1 block font-bold">{t('admin.fName')}</span>
                  <Input value={editing.name} required maxLength={80} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                </label>
                <label className="flex-1 text-sm">
                  <span className="mb-1 block font-bold">{t('admin.valueDescription')}</span>
                  <Input value={editing.description} maxLength={300} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
                </label>
                <Button type="submit">{t('admin.valueSave')}</Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>{t('admin.cancel')}</Button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{item.name}</p>
                  {item.description ? <p className="text-sm text-muted-foreground">{item.description}</p> : null}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant={item.is_managed ? 'outline' : 'secondary'}>{item.is_managed ? t('admin.valueSheet') : t('admin.valueOwn')}</Badge>
                    <span>{t('admin.valueUsage', { count: item.usage })}</span>
                    {item.is_managed ? <span>{t('admin.valueReadOnly')}</span> : null}
                  </div>
                </div>
                {item.is_managed ? null : (
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setEditing({ id: item.id, name: item.name, description: item.description ?? '' })}>
                      {t('admin.valueRename')}
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        setTarget('');
                        setDeleting(item);
                      }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => (open ? undefined : setDeleting(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.valueDeleteTitle', { name: deleting?.name ?? '' })}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.usage > 0 ? t('admin.valueMoveBody', { count: deleting.usage }) : t('admin.valueDeleteUnused')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleting && deleting.usage > 0 ? (
            <label className="block text-sm">
              <span className="mb-1 block font-bold">{t('admin.valueMoveTarget')}</span>
              <select
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm md:h-10"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              >
                <option value="" />
                {targets.map((option) => (
                  <option key={option.id} value={option.id}>{option.name}</option>
                ))}
              </select>
            </label>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={Boolean(deleting && deleting.usage > 0 && !target)} onClick={() => void confirmDelete()}>
              {deleting && deleting.usage > 0 ? t('admin.valueMoveConfirm', { count: deleting.usage }) : t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
