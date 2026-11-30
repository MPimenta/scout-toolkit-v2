'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Search, Calendar, Users, BookOpen } from 'lucide-react';
import { Ring, Rhombus } from '@/components/ui/motifs';
import { useLocale } from '@/components/locale/LocaleProvider';
import { useFeature } from '@/components/providers/FeaturesProvider';

export default function HomePage() {
  const { t } = useLocale();
  const showPublicPrograms = useFeature('public-programs');
  // Each card leads somewhere. The collaboration card describes public programmes, so it only exists when they do.
  const cards = [
    { href: '/activities', icon: Search, title: t('home.activitiesTitle'), body: t('home.activitiesBody') },
    { href: '/programs', icon: Calendar, title: t('home.programsTitle'), body: t('home.programsBody') },
    ...(showPublicPrograms ? [{ href: '/programs/public', icon: Users, title: t('home.collabTitle'), body: t('home.collabBody') }] : []),
    { href: '/activities', icon: BookOpen, title: t('home.resourcesTitle'), body: t('home.resourcesBody') },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section className="relative overflow-hidden py-20 text-center">
        <Ring className="pointer-events-none absolute -left-8 top-8 h-32 w-32 opacity-20" />
        <Rhombus outline className="pointer-events-none absolute -right-6 bottom-6 h-28 w-28 text-accent opacity-30" />
        <div className="container mx-auto px-4">
          <h1 className="mb-6 text-display font-bold sm:text-hero">
            <span className="text-primary">{t('productName')}</span>
          </h1>
          <p className="mb-8 text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('home.lead')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg">
              <Link href="/activities">{t('home.explore')}</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/programs">{t('home.createProgram')}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-16 bg-muted">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">
            {t('home.featuresTitle')}
          </h2>
          <div className={`grid md:grid-cols-2 gap-6 ${cards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            {cards.map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className="group block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Card className="h-full transition-colors group-hover:border-primary">
                  <CardHeader>
                    <card.icon className="h-8 w-8 text-primary mb-2" />
                    <CardTitle>{card.title}</CardTitle>
                    <CardDescription>{card.body}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">{t('home.ctaTitle')}</h2>
          <p className="text-xl text-muted-foreground mb-8">{t('home.ctaLead')}</p>
          <Button asChild size="lg">
            <Link href="/activities">{t('home.ctaButton')}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
