import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listBundledRubrics, loadRubric, MAX_RUBRIC_BYTES } from '../../src/adapters/rubrics.js';
import { RubricError } from '../../src/core/score.js';
import { tinyRubric } from '../helpers.js';

let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lse-rubrics-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('rubric loader', () => {
  it('lists and loads the bundled rubrics by id', async () => {
    expect(await listBundledRubrics()).toEqual(['home-services-hvac', 'security-services']);
    expect((await loadRubric('home-services-hvac', dir)).rubric.example).toBe(true);
  });

  it('loads a rubric file by path, relative to cwd', async () => {
    writeFileSync(join(dir, 'mine.json'), JSON.stringify(tinyRubric()));
    expect((await loadRubric('./mine.json', dir)).rubric.id).toBe('tiny');
  });

  it('rejects unknown ids, non-JSON extensions, bad JSON, oversize files and invalid rubrics', async () => {
    await expect(loadRubric('nope', dir)).rejects.toThrow(/no such rubric \(bundled: home-services-hvac, security-services\)/);
    await expect(loadRubric('./rubric.js', dir)).rejects.toThrow(/must be \.json/);
    writeFileSync(join(dir, 'bad.json'), '{');
    await expect(loadRubric('./bad.json', dir)).rejects.toThrow(/not valid JSON/);
    writeFileSync(join(dir, 'big.json'), ' '.repeat(MAX_RUBRIC_BYTES + 1));
    await expect(loadRubric('./big.json', dir)).rejects.toThrow(/larger than/);
    writeFileSync(join(dir, 'evil.json'), JSON.stringify(tinyRubric({ signals: [{ id: 's', label: 'S', points: 1, when: { pattern: '(a+)+$' } }] })));
    await expect(loadRubric('./evil.json', dir)).rejects.toThrow(RubricError);
  });
});
