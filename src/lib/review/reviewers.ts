/**
 * Admins who may review proposals. `REVIEWER_EMAILS` (comma-separated) narrows it to named admins;
 * when it is unset every admin may.
 */
export function parseReviewerEmails(raw = process.env['REVIEWER_EMAILS']): string[] {
  return (raw ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function canReview(email: string | null | undefined, raw = process.env['REVIEWER_EMAILS']): boolean {
  const allowed = parseReviewerEmails(raw);
  if (allowed.length === 0) return true;
  return !!email && allowed.includes(email.toLowerCase());
}
