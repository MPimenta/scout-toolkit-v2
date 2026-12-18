'use client';

import { useLocale } from '@/components/locale/LocaleProvider';

export default function AdminForbiddenPage() {
  const { t } = useLocale();
  return (
    <div className="container mx-auto px-4 py-16 text-center">
      <h1 className="text-2xl font-bold mb-2">{t('admin.forbidden')}</h1>
      <p className="text-muted-foreground">
        {t('admin.forbiddenBody')}
      </p>
    </div>
  );
}
