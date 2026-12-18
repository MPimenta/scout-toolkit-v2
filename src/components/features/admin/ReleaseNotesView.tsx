'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/locale/LocaleProvider';
import { RELEASE_CATEGORIES, releaseAsText, type ParsedReleaseNotes, type ReleaseCategory } from '@/lib/admin/release-notes';

const CATEGORY_KEY: Record<ReleaseCategory, string> = {
  Novo: 'releaseNotes.catNovo',
  Melhorado: 'releaseNotes.catMelhorado',
  Corrigido: 'releaseNotes.catCorrigido',
};

/** Every value from the file is printed as text: no markup in it is ever interpreted. */
export function ReleaseNotesView({ notes, missing }: { notes: ParsedReleaseNotes | null; missing: boolean }) {
  const { t } = useLocale();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (version: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(version);
    } catch {
      setCopied(`!${version}`);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold">{t('releaseNotes.title')}</h1>
      <p className="mb-8 text-muted-foreground">{t('releaseNotes.lead')}</p>

      {missing || !notes ? (
        <p role="status">{t('releaseNotes.missing')}</p>
      ) : (
        <>
          {notes.releases.length === 0 ? <p role="status">{t('releaseNotes.empty')}</p> : null}
          <ol aria-label={t('releaseNotes.listLabel')} className="space-y-8">
            {notes.releases.map((release) => (
              <li key={`${release.version}-${release.date}`} className="rounded-md border p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-bold">{release.version}</h2>
                  <span className="text-sm text-muted-foreground">{release.date}</span>
                  {/* The status is written out, so it does not depend on colour. */}
                  <Badge variant={release.status === 'planeada' ? 'outline' : 'default'}>
                    {release.status === 'planeada' ? t('releaseNotes.statusPlanned') : t('releaseNotes.statusReleased')}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                    onClick={() => void copy(release.version, releaseAsText(release))}
                  >
                    {t('releaseNotes.copy')}
                  </Button>
                </div>
                {release.summary ? <p className="mt-2">{release.summary}</p> : null}
                <p role="status" className="mt-1 text-sm text-muted-foreground">
                  {copied === release.version ? t('releaseNotes.copied') : copied === `!${release.version}` ? t('releaseNotes.copyFailed') : ''}
                </p>
                {RELEASE_CATEGORIES.filter((category) => release.items[category].length > 0).map((category) => (
                  <section key={category} className="mt-4">
                    <h3 className="mb-2 text-base font-bold text-primary">{t(CATEGORY_KEY[category])}</h3>
                    <ul className="list-disc space-y-1 pl-5">
                      {release.items[category].map((item, index) => (
                        <li key={`${category}-${index}`}>
                          {item.text}
                          {item.change ? (
                            <span className="ml-2 text-sm text-muted-foreground">{t('releaseNotes.change', { name: item.change })}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </li>
            ))}
          </ol>
          {notes.skipped.length > 0 ? (
            <div className="mt-8 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              <p className="font-bold">{t('releaseNotes.skipped', { count: notes.skipped.length })}</p>
              <ul className="mt-2 list-disc pl-5">
                {notes.skipped.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
