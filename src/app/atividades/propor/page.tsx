import { ActivityEditorForm } from '@/components/features/activities/ActivityEditorForm';
import { getServerMessages } from '@/lib/locale/server';

export default async function ProposeActivityPage() {
  const { activities } = await getServerMessages();
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">{activities.propose}</h1>
      <ActivityEditorForm action="/api/activities" submitLabel={activities.proposeSubmit} redirectTo="/atividades/minhas" />
    </div>
  );
}
