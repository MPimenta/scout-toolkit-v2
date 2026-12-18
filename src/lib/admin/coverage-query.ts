import { z } from 'zod';
import { COVERAGE_DIVISIONS, type CoverageFilters } from './coverage';

const optionalId = z.string().uuid().optional();

export const coverageQuerySchema = z.object({
  division: z.enum(COVERAGE_DIVISIONS as unknown as [string, ...string[]]).optional(),
  area: z.string().trim().min(1).max(10).optional(),
  format_id: optionalId,
  focus_id: optionalId,
});

/** Reads the filters from the query string, ignoring empty values. Returns an error text when one is invalid. */
export function parseCoverageQuery(params: URLSearchParams): { filters: CoverageFilters } | { error: string } {
  const raw: Record<string, string> = {};
  for (const key of ['division', 'area', 'format_id', 'focus_id']) {
    const value = params.get(key);
    if (value) raw[key] = value;
  }
  const parsed = coverageQuerySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Filtro inválido' };
  return { filters: parsed.data };
}
