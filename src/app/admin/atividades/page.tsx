'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/locale/LocaleProvider';
import type { ImageReplaceResult } from '@/lib/activities/image-files';

interface AdminActivity {
  id: string;
  name: string;
  is_approved: boolean;
}

export default function AdminActivitiesPage() {
  const { t } = useLocale();
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [imageMessage, setImageMessage] = useState<string | null>(null);

  const load = () => {
    fetch('/api/admin/activities')
      .then((response) => response.json())
      .then((data) => setActivities(data.activities ?? []));
  };

  useEffect(() => {
    load();
  }, []);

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
      <ul className="space-y-3">
        {activities.map((activity) => (
          <li key={activity.id} className="border rounded-md p-3 flex justify-between gap-3">
            <div>
              <Link href={`/admin/atividades/${activity.id}`} className="font-bold underline">
                {activity.name}
              </Link>
              <p className="text-sm text-muted-foreground">
                {activity.is_approved ? t('admin.published') : t('admin.pendingStatus')}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={async () => {
                await fetch(`/api/admin/activities/${activity.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ is_approved: !activity.is_approved }),
                });
                load();
              }}
            >
              {activity.is_approved ? t('admin.unpublish') : t('admin.approve')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
