import type { Metadata } from 'next';
import { OfflineView } from '@/components/pwa/OfflineView';
import { getServerMessages } from '@/lib/locale/server';

export async function generateMetadata(): Promise<Metadata> {
  const messages = await getServerMessages();
  return {
    title: `${messages.offline.title} - ${messages.productName}`,
    robots: { index: false },
  };
}

export default function OfflinePage() {
  return <OfflineView />;
}
