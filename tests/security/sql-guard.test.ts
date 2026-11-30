import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Guards against the ways a query can stop being parameterised:
 *  - sql.raw(...) puts text into the statement as it is;
 *  - db.execute(...) with a string built from variables;
 *  - ILIKE / LIKE with a pattern built from a typed term without escaping its wildcards
 *    (use likePattern / escapeLike from src/lib/db/like.ts).
 */
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const SRC = path.join(process.cwd(), 'src');
const FILES = sourceFiles(SRC).map((file) => ({
  name: path.relative(process.cwd(), file).split(path.sep).join('/'),
  text: fs.readFileSync(file, 'utf8'),
}));

/** The three patterns the guard looks for; exported through the test below so a planted example proves each one. */
export const RAW_SQL = /\bsql\.raw\s*\(/;
export const BUILT_EXECUTE = /\.execute\(\s*(?:`[^`]*\$\{|'[^']*'\s*\+|"[^"]*"\s*\+)/;
export const UNESCAPED_LIKE = /\bi?like\(\s*[^,()]+,\s*`[^`]*\$\{[^}]*\}[^`]*`\s*\)/;

describe('SQL guard', () => {
  it('flags a planted example of each pattern', () => {
    expect(RAW_SQL.test("db.select().from(t).where(sql.raw('id = ' + id))")).toBe(true);
    expect(BUILT_EXECUTE.test('await db.execute(`SELECT * FROM users WHERE id = ${id}`)')).toBe(true);
    expect(BUILT_EXECUTE.test("await db.execute('SELECT * FROM users WHERE id = ' + id)")).toBe(true);
    expect(UNESCAPED_LIKE.test('ilike(user.name, `%${q}%`)')).toBe(true);
    // The safe forms are not flagged.
    expect(UNESCAPED_LIKE.test('ilike(user.name, likePattern(q))')).toBe(false);
    expect(BUILT_EXECUTE.test("await db.execute('SELECT 1')")).toBe(false);
  });

  it('has no sql.raw in the application code', () => {
    expect(FILES.filter((file) => RAW_SQL.test(file.text)).map((file) => file.name)).toEqual([]);
  });

  it('has no db.execute with a string built from variables', () => {
    expect(FILES.filter((file) => BUILT_EXECUTE.test(file.text)).map((file) => file.name)).toEqual([]);
  });

  it('builds no ILIKE pattern from a typed term without escaping it', () => {
    expect(FILES.filter((file) => UNESCAPED_LIKE.test(file.text)).map((file) => file.name)).toEqual([]);
  });
});
