/**
 * Feedback loop: what the human reviewers decided on earlier proposals is shown to the reviewer in
 * the next batch, so it repeats what was accepted and stops suggesting what was rejected.
 */
export interface DecidedFinding {
  dimension: string;
  kind: string;
  target: string;
  rationale: string;
  suggested_value: string | null;
  status: 'accepted' | 'rejected';
  decision_reason: string | null;
}

const MAX_EACH = 12;
const MAX_TEXT = 260;

function clip(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
}

function line(finding: DecidedFinding): string {
  const reason = finding.decision_reason ? ` Motivo do revisor: ${clip(finding.decision_reason)}` : '';
  return `- [${finding.dimension} · ${finding.kind} ${finding.target}] ${clip(finding.rationale)}${reason}`;
}

/** Newest first in; prompt text out. Empty when nobody has decided anything yet. */
export function buildLessons(decided: DecidedFinding[]): string {
  const rejected = decided.filter((finding) => finding.status === 'rejected').slice(0, MAX_EACH);
  const accepted = decided.filter((finding) => finding.status === 'accepted').slice(0, MAX_EACH);
  if (rejected.length === 0 && accepted.length === 0) return '';

  const parts = [
    'APRENDIZAGEM COM AS DECISÕES DOS REVISORES HUMANOS (lotes anteriores). Usa-a para calibrar o que propões.',
  ];
  if (rejected.length) {
    parts.push('Propostas REJEITADAS (evita propor o mesmo tipo de alteração em casos semelhantes):', ...rejected.map(line));
  }
  if (accepted.length) {
    parts.push('Propostas ACEITES (o tipo de alteração que é útil):', ...accepted.map(line));
  }
  return parts.join('\n');
}
