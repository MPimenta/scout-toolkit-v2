/** Escapes the LIKE wildcards % and _ (and the escape character) so a typed term is matched as plain text. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => '\\' + char);
}

/** A "contains" pattern for ILIKE built from a typed term. */
export function likePattern(term: string): string {
  return `%${escapeLike(term)}%`;
}
