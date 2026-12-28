#!/usr/bin/env node
// lse: score, explain, draft, rubrics, demo. `main` takes its IO as arguments so tests can run it in-process.

import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { CompiledRubric } from '../core/conditions.js';
import { toCsv } from '../core/csv.js';
import { OutreachError, renderOutreachEmail } from '../core/outreach.js';
import { LEAD_ROW_COLUMNS, processLead, rankLeads, toLeadRow, type LeadRow, type ScoredLead } from '../core/pipeline.js';
import { RubricError } from '../core/score.js';
import { DataSourceError } from '../adapters/datasource/types.js';
import { fileSource, readAll } from '../adapters/datasource/files.js';
import { listBundledRubrics, loadRubric } from '../adapters/rubrics.js';
import { csvFileSink, jsonFileSink } from '../adapters/sink/files.js';
import { explain, rankedTable, tierSummary } from './render.js';

export interface CliIO {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly cwd: string;
  readonly now: () => Date;
}

// From src/cli (tsx) the samples are two levels up; from dist/src/cli (built) they are three.
const SAMPLE_DIR =
  ['../../examples/sample-data/', '../../../examples/sample-data/']
    .map((rel) => fileURLToPath(new URL(rel, import.meta.url)))
    .find((dir) => existsSync(join(dir, 'leads.sample.json'))) ?? fileURLToPath(new URL('../../examples/sample-data/', import.meta.url));

const HELP = `lse: B2B lead scoring engine

Usage:
  lse score <leads.json|csv> [--rubric ID|FILE] [--format table|json|csv] [--out DIR]
  lse explain <leads.json|csv> [--rubric ID|FILE] [--row N]
  lse draft <leads.json|csv> --row N --from NAME --company NAME --address "POSTAL ADDRESS" [--unsubscribe URL] [--rubric ID|FILE]
  lse rubrics [--check FILE]
  lse demo [--out DIR]

The default rubric is security-services. Rows are numbered from 1, in file order.
All data in examples/ is synthetic. lse draft writes a draft to the terminal; it never sends email.
`;

class UsageError extends Error {
  override readonly name = 'UsageError';
}

function need(value: string | undefined, what: string): string {
  if (!value) throw new UsageError(`missing ${what}\n\n${HELP}`);
  return value;
}

/** One entry per file row, in file order; `undefined` where the row was invalid (and reported). */
async function scoreFile(io: CliIO, path: string, rubric: CompiledRubric): Promise<(ScoredLead | undefined)[]> {
  const records = await readAll(fileSource(resolve(io.cwd, path)));
  return records.map((raw, i) => {
    const r = processLead(raw, rubric);
    if (r.ok) return r.value;
    io.stderr(`row ${i + 1} skipped: ${r.errors.join('; ')}\n`);
    return undefined;
  });
}

const valid = (rows: readonly (ScoredLead | undefined)[]): ScoredLead[] => rows.filter((s): s is ScoredLead => s !== undefined);

/** --row N means the Nth row of the file, the same numbering as the "row N skipped" messages. */
function pickRow(rows: readonly (ScoredLead | undefined)[], value: string | undefined): ScoredLead[] {
  if (value === undefined) return valid(rows);
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > rows.length) throw new UsageError(`--row must be between 1 and ${rows.length}`);
  const picked = rows[n - 1];
  if (!picked) throw new UsageError(`row ${n} is invalid and was skipped`);
  return [picked];
}

async function writeOutputs(io: CliIO, dir: string, rows: readonly LeadRow[]): Promise<string> {
  const json = await jsonFileSink<LeadRow>(join(dir, 'leads.json'), (r) => String(r.id)).write(rows);
  await csvFileSink<LeadRow>(join(dir, 'leads.csv'), LEAD_ROW_COLUMNS, 'id').write(rows);
  const shown = relative(io.cwd, dir) || '.'; // relative, so no home-folder path appears in output
  return `wrote ${rows.length} rows to ${join(shown, 'leads.json')} and ${join(shown, 'leads.csv')} (${json.inserted} new, ${json.updated} updated)`;
}

export async function main(argv: readonly string[], io: CliIO): Promise<number> {
  const [command, ...rest] = argv;
  try {
    const { values, positionals } = parseArgs({
      args: [...rest],
      allowPositionals: true,
      strict: true,
      options: {
        rubric: { type: 'string', default: 'security-services' },
        format: { type: 'string', default: 'table' },
        out: { type: 'string' },
        row: { type: 'string' },
        from: { type: 'string' },
        company: { type: 'string' },
        address: { type: 'string' },
        unsubscribe: { type: 'string' },
        check: { type: 'string' },
      },
    });

    switch (command) {
      case 'score': {
        const rubric = await loadRubric(values.rubric, io.cwd);
        const leads = rankLeads(valid(await scoreFile(io, need(positionals[0], 'leads file'), rubric)));
        const rows = leads.map((s) => toLeadRow(s, io.now()));
        if (values.format === 'json') io.stdout(`${JSON.stringify(rows, null, 2)}\n`);
        else if (values.format === 'csv') io.stdout(toCsv([LEAD_ROW_COLUMNS, ...rows.map((r) => LEAD_ROW_COLUMNS.map((c) => r[c]))]));
        else if (values.format === 'table') io.stdout(`${rankedTable(leads)}\n\n${tierSummary(leads)}\n`);
        else throw new UsageError('--format must be table, json or csv');
        if (values.out) io.stderr(`${await writeOutputs(io, resolve(io.cwd, values.out), rows)}\n`);
        return 0;
      }
      case 'explain': {
        const rubric = await loadRubric(values.rubric, io.cwd);
        const leads = pickRow(await scoreFile(io, need(positionals[0], 'leads file'), rubric), values.row);
        io.stdout(`${leads.map(explain).join('\n\n')}\n`);
        return 0;
      }
      case 'draft': {
        const rubric = await loadRubric(values.rubric, io.cwd);
        const [lead] = pickRow(await scoreFile(io, need(positionals[0], 'leads file'), rubric), need(values.row, '--row'));
        const draft = renderOutreachEmail(
          lead as ScoredLead,
          {
            senderName: need(values.from, '--from'),
            senderCompany: need(values.company, '--company'),
            postalAddress: need(values.address, '--address'),
            ...(values.unsubscribe !== undefined ? { unsubscribeUrl: values.unsubscribe } : {}),
          },
          rubric.rubric.serviceName,
        );
        io.stdout(`To: ${draft.to ?? '(no email on file)'}\nSubject: ${draft.subject}\n\n${draft.body}\n\n(draft only: nothing was sent)\n`);
        return 0;
      }
      case 'rubrics': {
        if (values.check) {
          const r = await loadRubric(values.check, io.cwd);
          io.stdout(`OK: ${r.rubric.id}, ${r.signals.length} signals, max ${r.rubric.maxScore}\n`);
          return 0;
        }
        for (const id of await listBundledRubrics()) {
          const { rubric } = await loadRubric(id, io.cwd);
          io.stdout(`${id.padEnd(20)} ${rubric.signals.length} signals, max ${rubric.maxScore}  ${rubric.label}\n`);
        }
        return 0;
      }
      case 'demo': {
        const out: LeadRow[] = [];
        let top: ScoredLead | undefined;
        for (const [rubricId, file] of [['security-services', 'leads.sample.json'], ['home-services-hvac', 'hvac-leads.sample.json']] as const) {
          const rubric = await loadRubric(rubricId, io.cwd);
          const leads = rankLeads(valid(await scoreFile(io, join(SAMPLE_DIR, file), rubric)));
          io.stdout(`Rubric: ${rubric.rubric.label}\n\n${rankedTable(leads)}\n\n${tierSummary(leads)}\n\n`);
          out.push(...leads.map((s) => toLeadRow(s, io.now())));
          top ??= leads[0];
        }
        if (top) io.stdout(`Why the top lead scored what it did:\n\n${explain(top)}\n\n`);
        io.stdout(`${await writeOutputs(io, resolve(io.cwd, values.out ?? 'out'), out)}\n`);
        io.stdout('All sample data is synthetic. No network calls, no API keys.\n');
        return 0;
      }
      case undefined:
      case 'help':
      case '--help':
        io.stdout(HELP);
        return command === undefined ? 2 : 0;
      default:
        throw new UsageError(`unknown command "${command}"\n\n${HELP}`);
    }
  } catch (error) {
    if (error instanceof UsageError || (error instanceof TypeError && 'code' in error && String(error.code).startsWith('ERR_PARSE_ARGS'))) {
      io.stderr(`${error.message}\n`);
      return 2;
    }
    if (error instanceof RubricError || error instanceof DataSourceError || error instanceof OutreachError) {
      io.stderr(`${error.message}\n`);
      return 1;
    }
    io.stderr('unexpected error\n');
    return 1;
  }
}

/* c8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2), {
    stdout: (t) => process.stdout.write(t),
    stderr: (t) => process.stderr.write(t),
    cwd: process.cwd(),
    now: () => new Date(),
  }).then((code) => {
    process.exitCode = code;
  });
}
/* c8 ignore stop */
