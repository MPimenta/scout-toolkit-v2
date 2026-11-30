'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { MessageSquare, Send, Star } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { log } from '@/lib/errors';
import { toast } from 'sonner';
import Link from 'next/link';
import type { PublicReply, ReactionKey, VoteValue } from '@/lib/ratings';
import { ReviewPost } from './ReviewPost';
import { useFeature } from '@/components/providers/FeaturesProvider';
import { useLocale } from '@/components/locale/LocaleProvider';
import { formatNumber } from '@/lib/locale/format';
import { withDiscussionDefaults, type ReviewPost as ReviewPostType } from './discussion';

interface ActivityRatingProps {
  activityId: string;
}

interface RatingsPayload {
  average: number;
  count: number;
  reviews: ReviewPostType[];
  mine: ReviewPostType | null;
}

function formatAverage(average: number, locale: string): string {
  return formatNumber(average, locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function ActivityRating({ activityId }: ActivityRatingProps) {
  const { data: session } = useSession();
  const { t, locale } = useLocale();
  const showDiscussion = useFeature('review-discussion');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [ratings, setRatings] = useState<ReviewPostType[]>([]);
  const [average, setAverage] = useState(0);
  const [count, setCount] = useState(0);

  const applyPayload = useCallback((payload: RatingsPayload) => {
    const reviews = payload.reviews.map(withDiscussionDefaults);
    setRatings(reviews);
    setAverage(payload.average);
    setCount(payload.count);

    if (payload.mine) {
      setRating(payload.mine.rating);
      setComment(payload.mine.comment);
    }
  }, []);

  const loadRatings = useCallback(async () => {
    const response = await fetch(`/api/activities/${activityId}/ratings`);
    if (!response.ok) {
      throw new Error('Failed to load ratings');
    }

    return (await response.json()) as RatingsPayload;
  }, [activityId]);

  useEffect(() => {
    let cancelled = false;

    setIsLoading(true);
    loadRatings()
      .then((payload) => {
        if (!cancelled) {
          applyPayload(payload);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          log.error('Error loading ratings', error as Error);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyPayload, loadRatings]);

  const refresh = async () => {
    applyPayload(await loadRatings());
  };

  const handleRatingSubmit = async () => {
    if (!session?.user || rating === 0) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/activities/${activityId}/ratings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rating,
          comment,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit rating');
      }

      applyPayload(await loadRatings());
      toast.success(t('ratings.sent'));
    } catch (error) {
      log.error('Error submitting rating', error as Error);
      toast.error(t('ratings.errSubmit'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (reviewId: string, value: VoteValue) => {
    const response = await fetch(`/api/activities/${activityId}/ratings/${reviewId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    });
    if (!response.ok) {
      toast.error(t('ratings.errVote'));
      return;
    }
    await refresh();
  };

  const handleReact = async (reviewId: string, key: ReactionKey) => {
    const response = await fetch(`/api/activities/${activityId}/ratings/${reviewId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) {
      toast.error(t('ratings.errReact'));
      return;
    }
    await refresh();
  };

  const loadReplies = async (reviewId: string): Promise<PublicReply[]> => {
    const response = await fetch(`/api/activities/${activityId}/ratings/${reviewId}/replies`);
    if (!response.ok) {
      toast.error(t('ratings.errLoadReplies'));
      return [];
    }
    const payload = (await response.json()) as { replies: PublicReply[] };
    return payload.replies;
  };

  const handleReply = async (reviewId: string, body: string, mentionUserId?: string | null) => {
    const response = await fetch(`/api/activities/${activityId}/ratings/${reviewId}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body, mentionUserId }),
    });
    if (!response.ok) {
      toast.error(t('ratings.errReply'));
      throw new Error('Failed to reply');
    }
    await refresh();
  };

  const handleEditReply = async (reviewId: string, replyId: string, body: string) => {
    const response = await fetch(
      `/api/activities/${activityId}/ratings/${reviewId}/replies/${replyId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      }
    );
    if (!response.ok) {
      toast.error(t('ratings.errEditReply'));
      throw new Error('Failed to edit reply');
    }
  };

  const handleDeleteReply = async (reviewId: string, replyId: string) => {
    const response = await fetch(
      `/api/activities/${activityId}/ratings/${reviewId}/replies/${replyId}`,
      { method: 'DELETE' }
    );
    if (!response.ok) {
      toast.error(t('ratings.errDeleteReply'));
      throw new Error('Failed to delete reply');
    }
    await refresh();
  };

  const handleReplyReact = async (reviewId: string, replyId: string, key: ReactionKey) => {
    const response = await fetch(
      `/api/activities/${activityId}/ratings/${reviewId}/replies/${replyId}/reactions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      }
    );
    if (!response.ok) {
      toast.error(t('ratings.errReact'));
      throw new Error('Failed to react');
    }
  };

  const renderStars = (value: number, interactive = false) => {
    return Array.from({ length: 5 }, (_, index) => (
      <button
        key={index}
        type="button"
        onClick={interactive ? () => setRating(index + 1) : undefined}
        className={`h-5 w-5 ${
          interactive ? 'cursor-pointer hover:scale-110 transition-transform' : ''
        }`}
        disabled={!interactive}
        aria-label={`${index + 1} ${index === 0 ? t('ratings.starOne') : t('ratings.starMany')}`}
      >
        <Star
          className={`h-5 w-5 ${
            index < value ? 'fill-accent text-accent' : 'text-border'
          }`}
        />
      </button>
    ));
  };

  const canWrite = Boolean(session?.user);
  const summary = (
    <div className="flex items-baseline gap-2">
      <h3 className="text-lg font-bold text-foreground">{t('ratings.sectionLabel')}</h3>
      <p className="text-sm text-muted-foreground">
        {t('ratings.summary', {
          average: formatAverage(average, locale),
          count,
          unit: count === 1 ? t('ratings.unitOne') : t('ratings.unitMany'),
        })}
      </p>
    </div>
  );

  return (
    <div className="space-y-6">
      {summary}

      {session ? (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-bold text-foreground">
                  {t('ratings.rateThis')}
                </label>
                <div className="flex gap-1">{renderStars(rating, true)}</div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-foreground">
                  {t('ratings.commentOptional')}
                </label>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t('ratings.commentPlaceholder')}
                  rows={3}
                />
              </div>

              <Button
                onClick={handleRatingSubmit}
                disabled={rating === 0 || isSubmitting}
                className="flex items-center gap-2"
              >
                <Send className="h-4 w-4" />
                {isSubmitting ? t('ratings.sendingDots') : t('ratings.submit')}
              </Button>
              {rating === 0 && (
                <p className="text-sm text-muted-foreground" role="note">
                  {t('ratings.pickStars')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="py-8 text-center">
          <MessageSquare className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <p className="mb-4 text-muted-foreground">
            {t('ratings.signInPrompt')}
          </p>
          <Button variant="outline" asChild>
            <Link href="/auth/signin">{t('auth.enterEaep')}</Link>
          </Button>
        </div>
      )}

      {ratings.length > 0 && (
        <div className="space-y-4">
          <h4 className="text-base font-bold text-foreground">
            {t('ratings.listTitle', { count: ratings.length })}
          </h4>

          {ratings.map((review) => (
            <ReviewPost
              key={review.id}
              review={review}
              currentUserId={session?.user?.id}
              canWrite={canWrite}
              onVote={handleVote}
              onReact={handleReact}
              onReplyReact={handleReplyReact}
              onReply={handleReply}
              onEditReply={handleEditReply}
              onDeleteReply={handleDeleteReply}
              loadReplies={loadReplies}
              discussion={showDiscussion}
            />
          ))}
        </div>
      )}

      {!isLoading && ratings.length === 0 && (
        <div className="py-8 text-center text-muted-foreground">
          <MessageSquare className="mx-auto mb-4 h-12 w-12" />
          <p>{t('ratings.firstPrompt')}</p>
        </div>
      )}
    </div>
  );
}
