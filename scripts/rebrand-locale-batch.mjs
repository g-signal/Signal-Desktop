// Batch-run rebrand-locale.mjs over every locale under _locales/, except a
// configurable skip list (e.g. zh-CN). Aggregates per-locale stats into a
// Markdown report at the path given on the CLI.
//
// Usage (PowerShell):
//   node scripts/rebrand-locale-batch.mjs scripts/rebrand-report.md
//   node scripts/rebrand-locale-batch.mjs scripts/rebrand-report.md --dry
//
// The Markdown report includes:
//   - Per-locale: entries scanned, entries changed, hits per rule.
//   - Totals across all processed locales.
//   - A list of skipped locales.
//   - A count of remaining matches for the replacement rules.

import { readdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit } from 'node:process';
import { rebrand, RULE_LABELS } from './rebrand-locale.mjs';

const args = argv.slice(2);
const dry = args.includes('--dry');
const reportPath =
  args.find(a => !a.startsWith('--')) ?? 'scripts/rebrand-report.md';

const SKIP = new Set(['zh-CN']);
const LOCALES_DIR = '_locales';

function listLocales() {
  return readdirSync(LOCALES_DIR)
    .filter(name => {
      const p = join(LOCALES_DIR, name);
      try {
        return statSync(p).isDirectory();
      } catch {
        return false;
      }
    })
    .sort();
}

const all = listLocales();
const processed = [];
const skipped = [];

for (const locale of all) {
  if (SKIP.has(locale)) {
    skipped.push(locale);
    continue;
  }
  const file = join(LOCALES_DIR, locale, 'messages.json');
  try {
    statSync(file);
  } catch {
    skipped.push(`${locale} (no messages.json)`);
    continue;
  }
  const stats = rebrand(file, { dry });
  processed.push({ locale, file, ...stats });
  console.log(
    `${locale.padEnd(8)}  entries=${String(stats.entries).padStart(4)}  ` +
      `changed=${String(stats.touched).padStart(4)}  ` +
      `rules=[${stats.perRule.join(',')}]  residual=${stats.residual}`
  );
}

// Build markdown report.
const totals = processed.reduce(
  (acc, p) => {
    acc.entries += p.entries;
    acc.touched += p.touched;
    acc.residual += p.residual;
    p.perRule.forEach((n, i) => {
      acc.perRule[i] += n;
    });
    return acc;
  },
  { entries: 0, touched: 0, residual: 0, perRule: RULE_LABELS.map(() => 0) }
);

const lines = [];
lines.push(`# Rebrand report — Signal → B&A`);
lines.push('');
lines.push(`Generated: ${new Date().toISOString()}`);
lines.push(`Mode: ${dry ? '**dry run** (no files written)' : 'applied'}`);
lines.push(
  `Skipped locales: ${skipped.length ? skipped.join(', ') : '(none)'}`
);
lines.push('');
lines.push('## Replacement rules');
lines.push('');
RULE_LABELS.forEach((l, i) => lines.push(`${i + 1}. ${l}`));
lines.push('');
lines.push(
  'Rules are applied in order, per `messageformat` string. Keys are never modified.'
);
lines.push('');
lines.push('## Totals');
lines.push('');
lines.push(`- Locales processed: **${processed.length}**`);
lines.push(`- Total entries scanned: **${totals.entries}**`);
lines.push(`- Total entries changed: **${totals.touched}**`);
lines.push(
  `- Remaining matches for the replacement rules: **${totals.residual}**`
);
lines.push('');
lines.push('| Rule | Hits |');
lines.push('|---|---:|');
RULE_LABELS.forEach((l, i) => lines.push(`| ${l} | ${totals.perRule[i]} |`));
lines.push('');
lines.push('## Per-locale stats');
lines.push('');
const ruleColumns = RULE_LABELS.map((_, index) => `r${index + 1}`).join(' | ');
lines.push(`| Locale | Entries | Changed | ${ruleColumns} | Residual |`);
lines.push(`|---|---:|---:|${'---:|'.repeat(RULE_LABELS.length)}---:|`);
for (const p of processed) {
  lines.push(
    `| ${p.locale} | ${p.entries} | ${p.touched} | ` +
      `${p.perRule.join(' | ')} | ${p.residual} |`
  );
}
lines.push('');
lines.push(
  `Rule legend: ${RULE_LABELS.map((label, index) => `r${index + 1} = \`${label}\``).join(', ')}.`
);
lines.push('');

writeFileSync(reportPath, lines.join('\n'));
console.log(`\nReport written to: ${reportPath}`);
console.log(`Processed: ${processed.length}, Skipped: ${skipped.length}`);
console.log(`Total residuals: ${totals.residual}`);

exit(totals.residual === 0 ? 0 : 1);
