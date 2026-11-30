'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Calendar, Clock, Users, Loader2 } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { usePrograms } from '@/hooks/usePrograms';
import { useProgramMutations } from '@/hooks/useProgramMutations';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useLocale } from '@/components/locale/LocaleProvider';
import { formatDate } from '@/lib/locale/format';
import { enumLabelList } from '@/lib/locale/labels';
import { LocalizedError, errorText } from '@/lib/errors/client-error';

interface Activity {
  id: string;
  name: string; // Now simple string after migration
  approximate_duration_minutes: number;
  group_sizes: string[];
}

interface AddToProgramModalProps {
  onClose: () => void;
  activity: Activity;
}

export function AddToProgramModal({ onClose, activity }: AddToProgramModalProps) {
  const { t, locale } = useLocale();
  const { data: session } = useSession();
  const { programs, loading: programsLoading, error: programsError, refetch: refetchPrograms } = usePrograms();
  const { createProgram, invalidateProgram } = useProgramMutations();
  const router = useRouter();
  const [selectedProgram, setSelectedProgram] = useState<string>('');
  const [showCreateProgram, setShowCreateProgram] = useState(false);
  const [newProgramName, setNewProgramName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddToProgram = async () => {
    if (!selectedProgram) return;

    setIsSubmitting(true);
    try {
      // Add activity to program via API
      const response = await fetch(`/api/programs/${selectedProgram}/entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // The server places the entry last and computes its times from the program start.
        body: JSON.stringify({
          entry_type: 'activity',
          activity_id: activity.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new LocalizedError('activities.addFailed', errorData.error?.message ?? 'Failed to add activity', errorData.error);
      }

      toast.success(t('activities.addedOk'));
      await invalidateProgram?.(selectedProgram);
      onClose();
      router.push(`/programs/${selectedProgram}`);
    } catch (error) {
      console.error('Error adding activity to program:', error);
      toast.error(errorText(error, t, 'activities.addError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateProgram = async () => {
    if (!newProgramName.trim()) return;

    setIsSubmitting(true);
    try {
      // Create new program
      const newProgram = await createProgram({
        name: newProgramName,
        date: new Date().toISOString().split('T')[0]!, // Today's date
        start_time: '09:00',
        is_public: false,
      });

      if (newProgram) {
        toast.success(t('activities.programCreatedOk'));
        
        // Refresh programs list
        await refetchPrograms();
        
        // Select the new program
        setSelectedProgram(newProgram.id);
        
        // Reset form
        setShowCreateProgram(false);
        setNewProgramName('');
        
        // Automatically add the activity to the new program
        setTimeout(() => {
          handleAddToProgram();
        }, 500);
      }
    } catch (error) {
      console.error('Error creating program:', error);
      toast.error(errorText(error, t, 'activities.programCreateError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!session) {
    return (
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('activities.addTitle')}</DialogTitle>
          </DialogHeader>
          <div className="text-center py-8">
            <p className="text-muted-foreground mb-4">
              {t('activities.addSignInLead')}
            </p>
            <Button variant="outline">{t('activities.addSignInButton')}</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl" data-testid="add-to-program-modal" data-activity-id={activity.id}>
        <DialogHeader>
          <DialogTitle>{t('activities.addTitle')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Activity Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t('activities.addSelected')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <h3 className="font-bold text-foreground">
                  {activity.name}
                </h3>
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {activity.approximate_duration_minutes} min
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {enumLabelList(t, 'groupSize', activity.group_sizes)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Program Selection */}
          {!showCreateProgram ? (
            <div className="space-y-4">
              <div>
                <Label htmlFor="program-select">{t('activities.addSelectProgram')}</Label>
                {programsLoading ? (
                  <div className="flex items-center gap-2 p-3 border rounded-md">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm text-muted-foreground">A carregar programas...</span>
                  </div>
                ) : programsError ? (
                  <div className="p-3 border border-destructive/20 rounded-md bg-destructive/5">
                    <p className="text-sm text-destructive">{t('errors.programsLoadDetail', { detail: programsError })}</p>
                  </div>
                ) : programs && programs.length > 0 ? (
                  <Select value={selectedProgram} onValueChange={setSelectedProgram}>
                    <SelectTrigger id="program-select">
                      <SelectValue placeholder={t('activities.addChooseProgram')} />
                    </SelectTrigger>
                    <SelectContent>
                      {programs.map((program) => (
                        <SelectItem key={program.id} value={program.id}>
                          <div>
                            <div className="font-bold">{program.name}</div>
                            {program.date && (
                              <div className="text-sm text-muted-foreground">
                                {formatDate(program.date, locale)}
                              </div>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="p-3 border border-muted rounded-md bg-muted/20">
                    <p className="text-sm text-muted-foreground text-center">
                      {t('activities.addNoPrograms')}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={() => setShowCreateProgram(true)}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {t('activities.addCreateNew')}
                </Button>
                
                <Button
                  onClick={handleAddToProgram}
                  disabled={!selectedProgram || isSubmitting || programsLoading || !programs || programs.length === 0}
                  className="flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  {isSubmitting ? t('activities.addAdding') : t('activities.addTitle')}
                </Button>
              </div>
            </div>
          ) : (
            /* Create New Program Form */
            <div className="space-y-4">
              <div>
                <Label htmlFor="program-name">{t('activities.addProgramName')}</Label>
                <Input
                  id="program-name"
                  value={newProgramName}
                  onChange={(e) => setNewProgramName(e.target.value)}
                  placeholder={t('activities.addProgramPlaceholder')}
                />
              </div>
               

              <div className="flex gap-2">
                <Button
                  onClick={() => setShowCreateProgram(false)}
                  variant="outline"
                >
                  {t('activities.addCancel')}
                </Button>
                 
                <Button
                  onClick={handleCreateProgram}
                  disabled={!newProgramName.trim() || isSubmitting}
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {isSubmitting ? t('activities.addCreating') : t('activities.addCreate')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
