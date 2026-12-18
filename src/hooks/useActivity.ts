import { useState, useEffect } from 'react';
import { useLocale } from '@/components/locale/LocaleProvider';
import type { RiskLevelValue } from '@/lib/activities/category-values';

interface EducationalGoal {
  id: string;
  title: string; // Now simple string after migration
  description?: string; // Now simple string after migration
  code: string;
  age_groups?: string[];
  area: {
    id: string;
    name: string; // Now simple string after migration
    description?: string; // Now simple string after migration
    icon: string;
    code: string;
  };
}

interface Sdg {
  id: string;
  number: number;
  name: string; // Now simple string after migration
  description: string; // Now simple string after migration
  icon_url: string;
  justification?: string | null;
}

interface ValueRef {
  id: string;
  code: string;
  name: string;
}

interface Activity {
  id: string;
  name: string; // Now simple string after migration
  description: string; // Now simple string after migration
  materials: string; // Now simple string after migration
  instructions?: string | null;
  approximate_duration_minutes: number;
  duration_min_minutes?: number | null;
  duration_max_minutes?: number | null;
  external_id?: string | null;
  format?: ValueRef | null;
  focus?: ValueRef | null;
  secondary_focus?: ValueRef | null;
  group_sizes: Array<'small' | 'medium' | 'large'>;
  effort_level: 'low' | 'medium' | 'high';
  locations: Array<'inside' | 'outside'>;
  age_groups: Array<'cub_scouts' | 'scouts' | 'adventurers' | 'rovers' | 'leaders'>;
  image_url?: string;
  created_at: string;
  updated_at: string;
  educational_goals: EducationalGoal[];
  sdgs: Sdg[];
  physical_risk_level?: RiskLevelValue | null;
  physical_risk?: string | null;
  physical_mitigation?: string | null;
  psychological_risk_level?: RiskLevelValue | null;
  psychological_risk?: string | null;
  psychological_mitigation?: string | null;
  source_url?: string | null;
  source?: { id: string; code: string; name: string; url: string | null; license: string | null } | null;
  objectives?: Array<{
    goal_id: string;
    code: string;
    title: string;
    age_group: string;
    behaviour: string | null;
  }>;
  challenges?: Array<{
    id: string;
    code: string;
    title: string;
    short_title?: string | null;
    integration_age_groups?: string[];
    age_group: string;
    type_code: string;
    type_name: string;
  }>;
}

interface UseActivityReturn {
  activity: Activity | null;
  loading: boolean;
  error: string | null;
}

export function useActivity(id: string): UseActivityReturn {
  const { t } = useLocale();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError(t('errors.activityIdRequired'));
      setLoading(false);
      return;
    }

    const fetchActivity = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const response = await fetch(`/api/activities/${id}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error(t('errors.activityNotFound'));
          }
          throw new Error(t('errors.activityLoad'));
        }
        
        const data = await response.json();
        setActivity(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errors.unknown'));
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [id, t]);

  return { activity, loading, error };
}
