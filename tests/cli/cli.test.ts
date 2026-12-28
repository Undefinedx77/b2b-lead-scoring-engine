import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type CliIO } from '../../src/cli/index.js';
import { ROOT, tinyRubric } from '../helpers.js';

const sample = (name: string) => new URL(`examples/sample-data/${name}`, ROOT).pathname;
let dir = '';
let out = '';
let err = '';
const io = (): CliIO => ({ stdout: (t) => (out += t), stderr: (t) => (err += t), cwd: dir, now: () => new Date('2026-12-01T00:00:00Z') });
const run = (...argv: string[]) => main(argv, io());
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'lse-cli-'));
  out = '';
  err = '';
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('lse CLI', () => {
  it('score prints a ranked table and the tier summary', async () => {
    expect(await run('score', sample('leads.sample.json'))).toBe(0);
    expect(out.split('\n')[1]).toBe(' 1  Harvest Moon Cultivation       Cannabis               16/20  HOT     $12,000  Call within 24 hours');
    expect(out).toContain('10 leads: 2 HOT, 3 WARM, 5 COLD');
  });

  it('score --format json|csv, and --out writes idempotent files', async () => {
    expect(await run('score', sample('hvac-leads.sample.csv'), '--rubric', 'home-services-hvac', '--format', 'json')).toBe(0);
    expect(JSON.parse(out)[0]).toMatchObject({ company: 'Example Plaza Offices', score: 15, tier: 'HOT', scored_at: '2026-12-01T00:00:00.000Z' });
    out = '';
    expect(await run('score', sample('leads.sample.json'), '--format', 'csv', '--out', 'o')).toBe(0);
    expect(out.split('\r\n')[0]?.startsWith('id,company,vertical')).toBe(true);
    expect(err).toBe('wrote 10 rows to o/leads.json and o/leads.csv (10 new, 0 updated)\n');
    err = '';
    await run('score', sample('leads.sample.json'), '--out', 'o');
    expect(err).toContain('(0 new, 10 updated)');
    expect(JSON.parse(readFileSync(join(dir, 'o', 'leads.json'), 'utf8'))).toHaveLength(10);
  });

  it('explain shows every point with its evidence', async () => {
    expect(await run('explain', sample('leads.sample.json'), '--row', '8')).toBe(0);
    expect(out).toBe('Metro Freight Hub (Logistics/Warehouse): 0/20 COLD, rubric security-services\n  (no signals matched)\n  next: Add to monthly nurture\n');
  });

  it('draft renders a CAN-SPAM draft and never sends', async () => {
    expect(await run('draft', sample('leads.sample.json'), '--row', '1', '--from', 'Sam', '--company', 'Example Co', '--address', '1 Example St')).toBe(0);
    expect(out).toContain('To: ops@greenleaf.example.com');
    expect(out).toContain('(draft only: nothing was sent)');
    err = '';
    expect(await run('draft', sample('leads.sample.json'), '--row', '1', '--from', 'Sam', '--company', 'Example Co', '--address', '{{postal_address}}')).toBe(1);
    expect(err).toContain('postalAddress still contains a placeholder');
  });

  it('rubrics lists bundled rubrics and --check validates a file', async () => {
    expect(await run('rubrics')).toBe(0);
    expect(out).toContain('security-services    12 signals, max 20');
    writeFileSync(join(dir, 'r.json'), JSON.stringify(tinyRubric({ signals: [{ id: 'x', label: 'X', points: 1, when: { pattern: '(' } }] })));
    expect(await run('rubrics', '--check', 'r.json')).toBe(1);
    expect(err).toContain('signals.0.when.pattern: pattern is not a valid regular expression');
    writeFileSync(join(dir, 'ok.json'), JSON.stringify(tinyRubric()));
    out = '';
    expect(await run('rubrics', '--check', 'ok.json')).toBe(0);
    expect(out).toBe('OK: tiny, 1 signals, max 10\n');
  });

  it('demo runs both rubrics, explains the top lead and writes out/', async () => {
    expect(await run('demo')).toBe(0);
    expect(out).toContain('10 leads: 2 HOT, 3 WARM, 5 COLD');
    expect(out).toContain('6 leads: 2 HOT, 2 WARM, 2 COLD');
    expect(out).toContain('wrote 16 rows to out/leads.json and out/leads.csv (16 new, 0 updated)');
    expect(out).not.toMatch(/\/(Users|home)\//);
  });

  it('skips invalid rows with a message and keeps going', async () => {
    writeFileSync(join(dir, 'mixed.json'), JSON.stringify([{ company: 'Ok Co', vertical: 'Industrial' }, { company: '', vertical: 'Nope' }]));
    expect(await run('score', 'mixed.json')).toBe(0);
    expect(err).toContain('row 2 skipped: vertical must be one of');
    expect(out).toContain('1 leads: 0 HOT, 0 WARM, 1 COLD'); // Industrial vertical alone is 3 points
  });

  it('--row counts file rows, so it agrees with the "row N skipped" messages', async () => {
    writeFileSync(join(dir, 'gap.json'), JSON.stringify([{ company: 'First', vertical: 'Industrial' }, { company: '' }, { company: 'Third', vertical: 'Cannabis' }]));
    expect(await run('explain', 'gap.json', '--row', '3')).toBe(0);
    expect(out.startsWith('Third (Cannabis)')).toBe(true);
    err = '';
    expect(await run('explain', 'gap.json', '--row', '2')).toBe(2);
    expect(err).toContain('row 2 is invalid and was skipped');
  });

  it.each([
    [[], 2],
    [['help'], 0],
    [['bogus'], 2],
    [['score'], 2],
    [['score', 'x.json', '--nope'], 2],
    [['score', 'x.txt'], 1],
    [['score', 'x.json', '--format', 'xml'], 2],
    [['score', 'x.json', '--rubric', 'nope'], 1],
    [['explain', 'x.json', '--row', '99'], 2],
  ])('%j exits %d', async (argv, code) => {
    writeFileSync(join(dir, 'x.json'), '[]');
    expect(await run(...argv)).toBe(code);
  });
});
