// Load a rubric by bundled id ("security-services") or by path to a .json file.
// The file is read as data and validated; nothing in it is executed (ADR-002).

import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CompiledRubric } from '../core/conditions.js';
import { parseRubric, RubricError } from '../core/score.js';

export const MAX_RUBRIC_BYTES = 256 * 1024;

// From src/adapters (tsx) the rubrics are two levels up; from dist/src/adapters (built) they are three.
export const BUNDLED_RUBRIC_DIR =
  ['../../rubrics/', '../../../rubrics/']
    .map((rel) => fileURLToPath(new URL(rel, import.meta.url)))
    .find((dir) => existsSync(join(dir, 'security-services.json'))) ?? fileURLToPath(new URL('../../rubrics/', import.meta.url));

export async function listBundledRubrics(): Promise<string[]> {
  return (await readdir(BUNDLED_RUBRIC_DIR)).filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json')).sort();
}

export async function loadRubric(idOrPath: string, cwd: string): Promise<CompiledRubric> {
  const path = /^[a-z0-9-]+$/.test(idOrPath) ? join(BUNDLED_RUBRIC_DIR, `${idOrPath}.json`) : resolve(cwd, idOrPath);
  if (!path.endsWith('.json')) throw new RubricError([`${idOrPath}: a rubric file must be .json`]);
  const info = await stat(path).catch(() => undefined);
  if (!info?.isFile()) throw new RubricError([`${idOrPath}: no such rubric (bundled: ${(await listBundledRubrics()).join(', ')})`]);
  if (info.size > MAX_RUBRIC_BYTES) throw new RubricError([`${idOrPath}: larger than ${MAX_RUBRIC_BYTES} bytes`]);
  let json: unknown;
  try {
    json = JSON.parse(await readFile(path, 'utf8'));
  } catch {
    throw new RubricError([`${idOrPath}: not valid JSON`]);
  }
  return parseRubric(json);
}
