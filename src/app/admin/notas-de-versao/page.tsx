import { getSession } from '@/lib/auth/utils';
import { getEffectiveRole } from '@/lib/auth/view-as';
import { loadReleaseNotes } from '@/lib/admin/release-notes-file';
import { ReleaseNotesView } from '@/components/features/admin/ReleaseNotesView';

// Read when asked, so a new deploy shows its own notes, and never cached for another user.
export const dynamic = 'force-dynamic';

export default async function ReleaseNotesPage() {
  // The admin layout already refuses other users; the page checks again so the file is never read for them.
  const session = await getSession();
  if (!session?.user?.id || (await getEffectiveRole(session.user.role)) !== 'admin') return null;

  const notes = await loadReleaseNotes();
  return <ReleaseNotesView notes={notes} missing={notes === null} />;
}
