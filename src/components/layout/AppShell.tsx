'use client';

import { usePathname } from 'next/navigation';
import { TopBar } from '@/components/layout/TopBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { SkipLink } from '@/components/layout/SkipLink';
import { ViewAsBanner } from '@/components/auth/ViewAsBanner';
import { LocaleSwitcher } from '@/components/locale/LocaleSwitcher';
import { useFeature } from '@/components/providers/FeaturesProvider';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const showLocaleSwitcher = useFeature('english-locale');
  const isAuth = pathname.startsWith('/auth/');
  // The offline page is stored by the service worker, so it carries no session-dependent chrome.
  const isOffline = pathname === '/offline';

  if (isAuth || isOffline) {
    return (
      <main id="main" tabIndex={-1} className="relative min-h-screen outline-none">
        <SkipLink />
        {isAuth && showLocaleSwitcher && (
          <div className="absolute right-2 top-2 z-10">
            <LocaleSwitcher />
          </div>
        )}
        {children}
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <TopBar />
      <Header />
      <ViewAsBanner />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Footer />
    </div>
  );
}
