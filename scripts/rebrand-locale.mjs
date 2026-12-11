// Rebrand a single locale's messages.json: Signal -> B&A.
//
// Behavior:
//   - Only mutates the `messageformat` string of each entry.
//   - Keys ("icu:...") are left untouched.
//   - Replaces support URLs, deep link schemes and brand names.
//   - Preserves ordinary words such as French "signalé" and Swedish "ringsignal".
//   - Preserves ICU placeholders ({var}, {n, plural, ...}, <tag>...</tag>),
//     since we never touch their syntax markers.
//
// Usage (PowerShell):
//   node scripts/rebrand-locale.mjs _locales/af-ZA/messages.json
//   node scripts/rebrand-locale.mjs _locales/af-ZA/messages.json --dry
//
// Defaults to _locales/af-ZA/messages.json when no path is provided.

import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { argv } from 'node:process';
import { pathToFileURL } from 'node:url';

const LOCAL_BRAND = {
  ar: /سي[جغ]نال/g,
  'bg-BG': /Сигнал/g,
  'fa-IR': /سیگنال/g,
  'gu-IN': /સિગ્નલ/g,
  'kn-IN': /ಸಿಗ್ನಲ್/g,
  'ky-KG': /Сигнал/g,
  'lv-LV': /Signālā/g,
  sr: /Сигнал/g,
  sv: /Signalen/g,
};

// Put the more specific matches before the brand name.
export const RULE_LABELS = [
  'support@signal.org',
  'signal.org/download',
  'sgnl://',
  'Signal Technology Foundation',
  'Localized brand name',
  'Signal',
  'signal',
];

export function rebrand(target, { dry }) {
  const locale = basename(dirname(target));
  const replacements = [
    [/support@signal\.org/g, 'support@baxs.com'],
    [/signal\.org\/download/g, 'ba-chat.com/download'],
    [/\bsgnl\s*:\s*\/\s*\//gi, 'baxs://'],
    [/Signal Technology Foundation/g, 'B&A Technology Foundation'],
    [
      Object.hasOwn(LOCAL_BRAND, locale) ? LOCAL_BRAND[locale] : undefined,
      'B&A',
    ],
    [/(?<![Rr]ing)Signal(?!er|é|ement)/g, 'B&A'],
    [/(?<![Rr]ing)signal(?!er|é|ement)/g, 'B&A'],
  ];
  const raw = readFileSync(target, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const data = JSON.parse(raw);

  let entries = 0;
  let touched = 0;
  let residual = 0;
  const perRule = replacements.map(() => 0);

  for (const entry of Object.values(data)) {
    if (typeof entry?.messageformat !== 'string') {
      continue;
    }
    entries += 1;
    const before = entry.messageformat;
    let after = before;
    replacements.forEach(([pattern, replacement], index) => {
      if (pattern) {
        perRule[index] += after.match(pattern)?.length ?? 0;
        after = after.replace(pattern, replacement);
      }
    });
    if (after !== before) {
      touched += 1;
      entry.messageformat = after;
    }
    for (const [pattern] of replacements) {
      if (pattern) {
        residual += after.match(pattern)?.length ?? 0;
      }
    }
  }

  if (!dry && touched > 0) {
    const out = JSON.stringify(data, null, 2).replace(/\n/g, eol) + eol;
    writeFileSync(target, out);
  }
  return { entries, touched, perRule, residual };
}

if (argv[1] && import.meta.url === pathToFileURL(resolve(argv[1])).href) {
  const args = argv.slice(2);
  const dry = args.includes('--dry');
  const target =
    args.find(arg => !arg.startsWith('--')) ?? '_locales/af-ZA/messages.json';
  const { entries, touched, perRule } = rebrand(target, { dry });

  console.log(`file:    ${target}`);
  console.log(`entries: ${entries}`);
  console.log(`changed: ${touched}`);
  console.log('replacements applied:');
  RULE_LABELS.forEach((label, index) => {
    console.log(`  ${label}: ${perRule[index]}`);
  });
  if (dry) {
    console.log('(dry run; file not written)');
  }
}
