import { redirect } from 'next/navigation';

/** The statistics area opens on the coverage view; usage keeps its own page. */
export default function StatisticsPage() {
  redirect('/admin/estatisticas/cobertura');
}
