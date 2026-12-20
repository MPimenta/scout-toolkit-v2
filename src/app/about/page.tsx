'use client';

import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useLocale } from '@/components/locale/LocaleProvider';
import { InstallEntry } from '@/components/pwa/InstallEntry';
import { useInstall } from '@/components/pwa/InstallProvider';
import { ACTIVITY_PLACEHOLDERS } from '@/lib/activities/placeholder-image';

const FEATURE_KEYS = ['about.feature1', 'about.feature2', 'about.feature3', 'about.feature4', 'about.feature5'] as const;

/** One scrolling column: mission, vision, what leaders can do, why the images are placeholders, and where the activities come from. */
export default function AboutPage() {
  const { t } = useLocale();
  const { mode: installMode } = useInstall();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <header className="mb-10">
        <h1 className="text-3xl font-bold mb-4">{t('about.title')}</h1>
        <p className="text-lg text-muted-foreground">{t('about.lead')}</p>
      </header>

      <div className="space-y-10">
        <section aria-labelledby="about-mission">
          <h2 id="about-mission" className="text-2xl font-bold mb-3">{t('about.mission')}</h2>
          <p className="leading-relaxed">{t('about.missionBody')}</p>
        </section>

        <section aria-labelledby="about-vision">
          <h2 id="about-vision" className="text-2xl font-bold mb-3">{t('about.vision')}</h2>
          <p className="leading-relaxed">{t('about.visionBody')}</p>
        </section>

        <section aria-labelledby="about-features">
          <h2 id="about-features" className="text-2xl font-bold mb-3">{t('about.features')}</h2>
          <ul className="list-disc space-y-2 pl-5 leading-relaxed">
            {FEATURE_KEYS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="about-images">
          <h2 id="about-images" className="text-2xl font-bold mb-3">{t('about.imagesTitle')}</h2>
          <p className="leading-relaxed">{t('about.imagesBody')}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-hidden="true">
            {ACTIVITY_PLACEHOLDERS.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="aspect-[4/3] w-full rounded-md object-cover" />
            ))}
          </div>
        </section>

        <section aria-labelledby="about-sources">
          <h2 id="about-sources" className="text-2xl font-bold mb-3">{t('about.sourcesTitle')}</h2>
          <p className="leading-relaxed">{t('about.sourcesBody')}</p>
          <p className="mt-3">
            <Link href="/about/sources" className="link-emphasis font-bold">
              {t('about.sourcesLink')} →
            </Link>
          </p>
        </section>

        {installMode && (
          <Card>
            <CardHeader>
              <CardTitle>{t('install.action')}</CardTitle>
              <CardDescription>{t('install.lead')}</CardDescription>
            </CardHeader>
            <CardContent>
              <InstallEntry variant="button" />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
