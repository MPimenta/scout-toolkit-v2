import type { PublicReply, PublicReview, ReactionKey } from '@/lib/ratings';
import { emptyDiscussionSummary } from '@/lib/ratings';

/** Reactions with their emoji and the message key of their label. */
export const REACTION_LABELS: { key: ReactionKey; emoji: string; labelKey: string }[] = [
  { key: 'gosto', emoji: '👍', labelKey: 'ratings.reactionGosto' },
  { key: 'adorei', emoji: '❤️', labelKey: 'ratings.reactionAdorei' },
  { key: 'haha', emoji: '😄', labelKey: 'ratings.reactionHaha' },
  { key: 'wow', emoji: '😮', labelKey: 'ratings.reactionWow' },
  { key: 'triste', emoji: '😢', labelKey: 'ratings.reactionTriste' },
];

export type ReviewPost = PublicReview;

export function withDiscussionDefaults(review: Partial<PublicReview> & Pick<
  PublicReview,
  'id' | 'userId' | 'userName' | 'userEmail' | 'rating' | 'comment' | 'createdAt'
>): ReviewPost {
  return {
    ...emptyDiscussionSummary(),
    ...review,
    reactions: review.reactions ?? emptyDiscussionSummary().reactions,
  };
}

export type ReplyPost = PublicReply;
