// PostgreSQL text cannot hold a NUL character; a query that carries one fails with a 500.
const NUL = new RegExp(String.fromCharCode(0), 'g');

/** Escapes the LIKE wildcards % and _ (and the escape character) so a typed term is matched as plain text. NUL characters are dropped. */
export function escapeLike(value: string): string {
  return value.replace(NUL, '').replace(/[\\%_]/g, (char) => '\\' + char);
}

/** A "contains" pattern for ILIKE built from a typed term. */
export function likePattern(term: string): string {
  return `%${escapeLike(term)}%`;
}
