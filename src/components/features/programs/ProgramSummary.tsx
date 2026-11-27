'use client';

import React from 'react';
import { useLocale } from '@/components/locale/LocaleProvider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Target, Globe, Users, Activity } from 'lucide-react';
import { ObjectivePill, pillAgeGroups } from '../activities/ObjectivePill';
import { ProgramEntry } from '../../../../drizzle/schema/programs';
import { ActivitiesResponse } from '@/hooks/useActivities';

/**
 * Props for the ProgramSummary component
 */
interface ProgramSummaryProps {
  entries: ProgramEntry[];
  activities: ActivitiesResponse['activities'];
  programStartTime: string;
  totalDuration: number;
}

/**
 * ProgramSummary component for displaying program statistics and overview
 * Shows activity counts, educational goals, SDGs, and other program metrics
 * @param entries - Array of program entries to analyze
 * @param activities - Array of available activities for reference
 * @param programStartTime - The start time of the program
 * @param totalDuration - Total duration of the program in minutes
 * @returns JSX element representing the program summary
 */
export function ProgramSummary({ 
  entries, 
  activities, 
  programStartTime, 
  totalDuration 
}: ProgramSummaryProps) {
  const { t } = useLocale();
  // Calculate summary statistics
  const activityCount = entries.filter(entry => entry.entry_type === 'activity').length;
  const customBlockCount = entries.filter(entry => entry.entry_type === 'custom').length;
  
  // Get all educational goals and SDGs from activities
  // One entry per objective; its age groups are the divisions of the program's own activities that it belongs to.
  const allEducationalGoals = new Map<string, { id: string; code: string; title: string; age_groups: string[] }>();
  const allSDGs = new Map();

  entries.forEach(entry => {
    if (entry.entry_type === 'activity' && entry.activity_id) {
      const activity = activities.find(a => a.id === entry.activity_id);
      if (activity) {
        // Collect educational goals
        activity.educational_goals?.forEach(goal => {
          const shared = pillAgeGroups(goal, activity.age_groups);
          const known = allEducationalGoals.get(goal.id);
          allEducationalGoals.set(goal.id, {
            id: goal.id,
            code: goal.code,
            title: goal.title,
            age_groups: [...new Set([...(known?.age_groups ?? []), ...shared])],
          });
        });

        // Collect SDGs
        activity.sdgs?.forEach(sdg => {
          allSDGs.set(sdg.id, sdg);
        });
      }
    }
  });

  const hours = Math.floor(totalDuration / 60);
  const minutes = totalDuration % 60;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {/* Program Overview */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Activity className="h-4 w-4" />
            {t('programs.summaryTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>{t('programs.totalDuration', { hours, minutes })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{t('programs.summaryCounts', { activities: activityCount, blocks: customBlockCount })}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t('programs.startColon')}</span>
            <span>{programStartTime}</span>
          </div>
        </CardContent>
      </Card>

      {/* Educational Goals */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Target className="h-4 w-4" />
            {t('programs.goalsTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {allEducationalGoals.size > 0 ? (
            <div className="flex flex-wrap gap-1">
              {Array.from(allEducationalGoals.values()).map(goal => (
                <ObjectivePill key={goal.id} objective={goal} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('programs.noGoals')}</p>
          )}
        </CardContent>
      </Card>

      {/* SDGs */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Globe className="h-4 w-4" />
            {t('programs.sdgHeading')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {allSDGs.size > 0 ? (
            <div className="flex flex-wrap gap-1">
              {Array.from(allSDGs.values()).map(sdg => (
                <Badge key={sdg.id} variant="outline" className="text-xs">
                  <div className="flex items-center gap-1">
                    {sdg.icon_url ? (
                      <img
                        src={sdg.icon_url}
                        alt={`SDG ${sdg.number}`}
                        className="w-4 h-4 object-contain"
                      />
                    ) : (
                      <span className="text-xs">🌱</span>
                    )}
                    <span>{sdg.number}</span>
                  </div>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('programs.noSdgs')}</p>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
