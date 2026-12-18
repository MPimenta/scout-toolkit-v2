'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useFeature } from '@/components/providers/FeaturesProvider';
import { useLocale } from '@/components/locale/LocaleProvider';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useProgramMutations } from '@/hooks/useProgramMutations';
import { toast } from 'sonner';
import { log } from '@/lib/errors';
import { validateProps } from '@/lib/validation';
import { specificSchemas } from '@/lib/validation/component-schemas';
import { errorText } from '@/lib/errors/client-error';

/**
 * Form data type for editing program metadata
 */
type EditProgramFormData = {
  name: string;
  date: string;
  start_time: string;
  is_public: boolean;
};

/**
 * Props for the EditProgramModal component
 */
interface EditProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  program: {
    id: string;
    name: string;
    date?: string | null;
    start_time: string;
    is_public: boolean;
  };
  onSuccess?: () => void;
}

/**
 * EditProgramModal component for editing program metadata
 * Provides a form interface for updating program name, date, start time, and public status
 * @param isOpen - Whether the modal is open
 * @param onClose - Function to call when closing the modal
 * @param program - The program object to edit
 * @param onSuccess - Optional callback when edit is successful
 * @returns JSX element representing the edit program modal
 */
export function EditProgramModal({ isOpen, onClose, program, onSuccess }: EditProgramModalProps) {
  const showPublicToggle = useFeature('public-programs');
  // Validate props in development
  if (process.env.NODE_ENV === 'development') {
    validateProps({ isOpen, onClose, program, onSuccess }, specificSchemas.editProgramModal, 'EditProgramModal');
  }

  const { t } = useLocale();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<EditProgramFormData>({
    name: program.name,
    date: program.date || '',
    start_time: program.start_time,
    is_public: program.is_public,
  });
  const [errors, setErrors] = useState<Partial<EditProgramFormData>>({});
  const { updateProgram } = useProgramMutations();

  /**
   * Validates form data
   * @param data - The form data to validate
   * @returns Validation errors object
   */
  const validateForm = (data: EditProgramFormData): Partial<EditProgramFormData> => {
    const newErrors: Partial<EditProgramFormData> = {};
    
    if (!data.name.trim()) {
      newErrors.name = t('programs.editNameRequired');
    } else if (data.name.length > 100) {
      newErrors.name = t('programs.editNameTooLong');
    }
    
    if (!data.start_time) {
      newErrors.start_time = t('programs.editStartRequired');
    }
    
    return newErrors;
  };

  /**
   * Handles form submission and program update
   */
  const onSubmit = async () => {
    const validationErrors = validateForm(formData);
    setErrors(validationErrors);
    
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    try {
      log.info('Updating program metadata', { programId: program.id, data: formData });
      
      await updateProgram(program.id, {
        name: formData.name,
        date: formData.date || undefined,
        start_time: formData.start_time,
        is_public: formData.is_public,
      });

      toast.success(t('programs.editUpdated'), {
        description: t('programs.editUpdatedDetail'),
      });

      onSuccess?.();
      onClose();
    } catch (error) {
      log.error('Error updating program', error instanceof Error ? error : new Error(String(error)));
      toast.error(t('programs.editError'), {
        description: errorText(error, t, 'programs.editUnexpected'),
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handles modal close and resets form
   */
  const handleClose = () => {
    setFormData({
      name: program.name,
      date: program.date || '',
      start_time: program.start_time,
      is_public: program.is_public,
    });
    setErrors({});
    onClose();
  };

  /**
   * Handles input changes
   * @param field - The field name to update
   * @param value - The new value
   */
  const handleInputChange = (field: keyof EditProgramFormData, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('programs.editTitle')}</DialogTitle>
          <DialogDescription>
            {t('programs.editLead')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t('programs.editNameLabel')}</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder={t('programs.editNamePlaceholder')}
              disabled={isLoading}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">{t('programs.dateOptional')}</Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => handleInputChange('date', e.target.value)}
              disabled={isLoading}
            />
            {errors.date && (
              <p className="text-sm text-destructive">{errors.date}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_time">{t('programs.editStartLabel')}</Label>
            <Input
              id="start_time"
              type="time"
              value={formData.start_time}
              onChange={(e) => handleInputChange('start_time', e.target.value)}
              disabled={isLoading}
            />
            {errors.start_time && (
              <p className="text-sm text-destructive">{errors.start_time}</p>
            )}
          </div>

          {showPublicToggle && (
            <>
              <div className="flex items-center space-x-2">
                <Switch
                  id="is_public"
                  checked={formData.is_public}
                  onCheckedChange={(checked) => handleInputChange('is_public', checked)}
                  disabled={isLoading}
                />
                <Label htmlFor="is_public">{t('programs.editPublicLabel')}</Label>
              </div>
              <p className="text-sm text-muted-foreground">
                {t('programs.editPublicHint')}
              </p>
            </>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              {t('programs.cancel')}
            </Button>
            <Button onClick={onSubmit} disabled={isLoading}>
              {isLoading ? t('programs.saving') : t('programs.save')}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
