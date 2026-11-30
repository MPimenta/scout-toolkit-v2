import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Secrets stay on the server. A client component ("use client") is bundled for the browser, so it must
 * not read a secret from the environment or import a server-only module (the database, the Orgo write
 * client). Only variables named NEXT_PUBLIC_* may reach a bundle, and none of them may be a secret.
 */
const SECRETS = [
  'ORGO_API_TOKEN',
  'ORGO_CLIENT_SECRET',
  'NEXTAUTH_SECRET',
  'AZURE_STORAGE_CONNECTION_STRING',
  'ANTHROPIC_API_KEY',
  'CRON_SECRET',
  'DATABASE_URL',
];

const SERVER_ONLY_IMPORTS = [
  '@/lib/db/server',
  '@/lib/orgo/client',
  '@/lib/orgo/config',
  '@/lib/auth/config',
  '@/lib/review/reviewer',
  '@/lib/storage',
];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const FILES = sourceFiles(path.join(process.cwd(), 'src')).map((file) => ({
  name: path.relative(process.cwd(), file).split(path.sep).join('/'),
  text: fs.readFileSync(file, 'utf8'),
}));

const CLIENT_FILES = FILES.filter((file) => /^\s*(['"])use client\1/.test(file.text));

describe('secrets and server-only code', () => {
  it('finds the client components it is meant to check', () => {
    expect(CLIENT_FILES.length).toBeGreaterThan(20);
  });

  it('no client component reads a secret from the environment', () => {
    const leaks = CLIENT_FILES.filter((file) => SECRETS.some((secret) => file.text.includes(secret))).map((file) => file.name);
    expect(leaks).toEqual([]);
  });

  it('no client component imports a server-only module', () => {
    const offenders = CLIENT_FILES.filter((file) =>
      SERVER_ONLY_IMPORTS.some((module) => new RegExp(`from\\s+['"]${module.replace(/[/.]/g, '\\$&')}['"]`).test(file.text))
    ).map((file) => file.name);
    expect(offenders).toEqual([]);
  });

  it('no NEXT_PUBLIC variable carries a secret', () => {
    const exposed = FILES.flatMap((file) =>
      [...file.text.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)]
        .map((match) => match[0])
        .filter((name) => /SECRET|TOKEN|KEY|PASSWORD|CONNECTION/.test(name))
        .map((name) => `${file.name}: ${name}`)
    );
    expect(exposed).toEqual([]);
  });

  it('would catch a planted leak (self-check of the patterns)', () => {
    const planted = `'use client';\nimport { db } from '@/lib/db/server';\nconst t = process.env['ORGO_API_TOKEN'];`;
    expect(/^\s*(['"])use client\1/.test(planted)).toBe(true);
    expect(SECRETS.some((secret) => planted.includes(secret))).toBe(true);
    expect(new RegExp(`from\\s+['"]${'@/lib/db/server'.replace(/[/.]/g, '\\$&')}['"]`).test(planted)).toBe(true);
  });
});
