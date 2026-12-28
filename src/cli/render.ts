// Plain-text tables for the terminal. No colors, so output is the same in a pipe, a log or CI.
import type { ScoredLead } from '../core/pipeline.js';

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const pad = (s: string, w: number) => (s.length > w ? `${s.slice(0, w - 1)}…` : s.padEnd(w));

export function rankedTable(leads: readonly ScoredLead[]): string {
  const head = ` #  ${pad('Company', 30)} ${pad('Vertical', 20)} ${'Score'.padStart(7)}  ${pad('Tier', 5)} ${'Value/mo'.padStart(9)}  Next action`;
  const rows = leads.map(
    (s, i) =>
      `${String(i + 1).padStart(2)}  ${pad(s.lead.company, 30)} ${pad(s.lead.vertical, 20)} ${`${s.result.score}/${s.result.max_score}`.padStart(7)}  ${pad(s.result.tier, 5)} ${money(s.lead.estValue).padStart(9)}  ${s.result.next_action}`,
  );
  return [head, ...rows].join('\n');
}

export function tierSummary(leads: readonly ScoredLead[]): string {
  const count = (t: string) => leads.filter((s) => s.result.tier === t).length;
  return `${leads.length} leads: ${count('HOT')} HOT, ${count('WARM')} WARM, ${count('COLD')} COLD`;
}

export function explain(s: ScoredLead): string {
  const lines = [
    `${s.lead.company} (${s.lead.vertical}): ${s.result.score}/${s.result.max_score} ${s.result.tier}, rubric ${s.result.rubric}`,
    ...s.result.signals.map((x) => `  +${x.points}  ${x.reason}${x.evidence.length ? `  [${x.evidence.join(', ')}]` : ''}`),
  ];
  if (s.result.signals.length === 0) lines.push('  (no signals matched)');
  if (s.result.raw_score > s.result.score) lines.push(`  capped at ${s.result.max_score} (raw ${s.result.raw_score})`);
  for (const w of s.warnings) lines.push(`  warning: ${w}`);
  lines.push(`  next: ${s.result.next_action}`);
  return lines.join('\n');
}
