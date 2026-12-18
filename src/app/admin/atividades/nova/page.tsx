import { ActivityEditorForm } from '@/components/features/activities/ActivityEditorForm';
import { getServerMessages } from '@/lib/locale/server';

export default async function NewAdminActivityPage() {
  const { admin } = await getServerMessages();
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">{admin.newActivity}</h1>
      <ActivityEditorForm action="/api/admin/activities" submitLabel={admin.create} />
    </div>
  );
}
