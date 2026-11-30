import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseReleaseNotes, type ParsedReleaseNotes } from './release-notes';

/** The file the page reads. The build traces it (next.config.ts, outputFileTracingIncludes) so it is in the deployed bundle. */
export const RELEASE_NOTES_PATH = path.join(process.cwd(), 'docs', 'release-notes.md');

export async function loadReleaseNotes(file = RELEASE_NOTES_PATH): Promise<ParsedReleaseNotes | null> {
  try {
    return parseReleaseNotes(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}
