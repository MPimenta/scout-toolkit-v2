'use client';

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Clock, Users, MapPin } from 'lucide-react';
import { useLocale } from '@/components/locale/LocaleProvider';

/**
 * Props for the AddCustomBlockModal component
 */
interface AddCustomBlockModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (title: string, durationMinutes: number) => void;
}

/**
 * AddCustomBlockModal component for creating custom program blocks
 * Allows users to add custom time blocks with title, duration, and optional details
 * @param open - Whether the modal is open
 * @param onClose - Callback function to close the modal
 * @param onAdd - Callback function when a custom block is created
 * @returns JSX element representing the custom block creation modal
 */
export function AddCustomBlockModal({ open, onClose, onAdd }: AddCustomBlockModalProps) {
  const { t } = useLocale();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationHours, setDurationHours] = useState(0);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [location, setLocation] = useState('');
  const [participants, setParticipants] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) return;
    
    const totalMinutes = durationHours * 60 + durationMinutes;
    onAdd(title.trim(), totalMinutes);
    
    // Reset form
    setTitle('');
    setDescription('');
    setDurationHours(0);
    setDurationMinutes(30);
    setLocation('');
    setParticipants('');
  };

  const handleClose = () => {
    // Reset form on close
    setTitle('');
    setDescription('');
    setDurationHours(0);
    setDurationMinutes(30);
    setLocation('');
    setParticipants('');
    onClose();
  };

  const isValid = title.trim().length > 0 && (durationHours > 0 || durationMinutes > 0);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('programs.cbTitle')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">{t('programs.cbBlockTitle')}</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('programs.cbBlockTitlePlaceholder')}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">{t('programs.cbDescription')}</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('programs.cbDescriptionPlaceholder')}
              rows={3}
            />
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <Label>{t('programs.cbDuration')}</Label>
            <div className="flex gap-3">
              <div className="flex-1">
                <Label htmlFor="hours" className="text-sm text-muted-foreground">{t('programs.cbHours')}</Label>
                <Input
                  id="hours"
                  type="number"
                  min="0"
                  max="24"
                  value={durationHours}
                  onChange={(e) => setDurationHours(parseInt(e.target.value) || 0)}
                  className="text-center"
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="minutes" className="text-sm text-muted-foreground">{t('programs.cbMinutes')}</Label>
                <Input
                  id="minutes"
                  type="number"
                  min="0"
                  max="59"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 0)}
                  className="text-center"
                />
              </div>
            </div>
            <div className="text-sm text-muted-foreground flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {t('programs.cbTotal')} {durationHours > 0 ? `${durationHours}h ` : ''}{durationMinutes > 0 ? `${durationMinutes}min` : ''}
            </div>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label htmlFor="location">{t('programs.cbLocation')}</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t('programs.cbLocationPlaceholder')}
                className="pl-10"
              />
            </div>
          </div>

          {/* Participants */}
          <div className="space-y-2">
            <Label htmlFor="participants">{t('programs.cbParticipants')}</Label>
            <div className="relative">
              <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="participants"
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                placeholder={t('programs.cbParticipantsPlaceholder')}
                className="pl-10"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              {t('programs.cancel')}
            </Button>
            <Button type="submit" disabled={!isValid}>
              {t('programs.cbAdd')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
