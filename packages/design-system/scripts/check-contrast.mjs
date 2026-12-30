#!/usr/bin/env node
/**
 * Fail the build when any level's role pair falls below its minimum ratio.
 *
 * This is the gate that makes the ladder maintainable. Every colour in
 * `levels.ts` is a literal, so the whole matrix — every level x every text,
 * accent, intent and border against every surface — is computable as data, with
 * no browser and no screenshot. The alternative is reviewing that matrix by eye
 * on every palette change, which nobody does twice.
 *
 *   node scripts/check-contrast.mjs            fail on violations
 *   node scripts/check-contrast.mjs --report   print the full matrix, always exit 0
 */

import {
  auditContrast,
  auditHueAgreement,
  auditReaderApca,
  auditReaderColors,
  auditRestraint,
  auditSelectionDevices,
  auditTextHierarchy,
  isReadableTextPair,
} from '../src/theme/contrast.ts';
import { LEVELS, READER_COLOR_SETS, THEME_LEVELS } from '../src/theme/levels.ts';
import { readerLadder } from '../src/theme/preferences.ts';
import { CSS_MEDIUM, MEDIA_DEFINITIONS, isMedium } from '../src/theme/media.ts';

const report = process.argv.includes('--report');
// Which Medium's floors to enforce. The gate defaults to `web` — the Medium
// `theme.css` carries — and `--medium=video` audits the stricter frame floors.
// ADR 0004: colour values do not vary by Medium, but the floors they clear do.
const mediumArg = process.argv.find((a) => a.startsWith('--medium='))?.split('=')[1];
const medium = isMedium(mediumArg) ? mediumArg : CSS_MEDIUM;
const floor = MEDIA_DEFINITIONS[medium].contrastFloor;

const results = auditContrast(LEVELS, floor);
const failures = results.filter((r) => !r.passes);

// Every combination of settings a reader can choose, held to the same floors, and
// each colour set seen through the vision it is for (ADR 0018).
const readerFailures = [undefined, ...READER_COLOR_SETS].flatMap((colors) =>
  [undefined, 'high'].flatMap((contrast) =>
    colors || contrast
      ? auditContrast(readerLadder(LEVELS, { colors, contrast }), floor)
        .filter((r) => !r.passes)
        .map((r) => ({ ...r, setting: [colors, contrast && 'high contrast'].filter(Boolean).join(' + ') }))
      : [],
  ),
);
const readerColors = auditReaderColors(LEVELS);
const readerColorFailures = readerColors.filter((r) => !r.passes);
const readerApca = auditReaderApca(LEVELS);
const readerApcaFailures = readerApca.filter((r) => !r.passes);

// The state rule: a selected tab is marked with an accent fill or edge, never
// with one surface against another. The devices must clear 3:1 on every level;
// the surface pairs are printed so the reason they are not a device is in the
// output, not in someone's memory.
const devices = auditSelectionDevices(LEVELS);

// Whether each Role holds the value of the Hue it declares itself to be. Not a
// contrast question — both sides clear their own floors — but the drift ADR 0001
// rejects its third option over, and the one this repo actually shipped for a
// commit. See `auditHueAgreement`.
const agreement = auditHueAgreement(LEVELS);
const agreementFailures = agreement.filter((r) => !r.passes);
const deviceFailures = devices.filter((r) => r.device !== 'surface pair' && !r.passes);
const surfacePairs = devices.filter((r) => r.device === 'surface pair');
const surfacePairPasses = surfacePairs.filter((r) => r.passes);

// APCA alongside the WCAG ratio, reported and never gated on default Levels:
// WCAG 2 overrates light text on dark, so a pair can pass here and still be the
// weakest on the page (#372). Selection devices and the scrim are not text, and
// carry no Lc. Accessibility Mode ladders gate APCA and text hierarchy via
// `auditReaderApca` (ADR 0018).
const lc = (r) => (r.apca == null ? '       ' : `Lc ${r.apca.toFixed(0).padStart(4)}`);
const fmt = (r) =>
  `${r.ratio.toFixed(2).padStart(5)}:1  ${lc(r)}  (min ${r.minimum})  ${r.pair}  ${r.foreground} on ${r.background}`;

const hierarchy = auditTextHierarchy(LEVELS);
// Ceilings and distances: what a Level may not overdo. See RESTRAINT in contrast.ts.
const restraint = auditRestraint(LEVELS);
const restraintFailures = restraint.filter((r) => !r.passes);
const readablePairs = results.filter(isReadableTextPair);
const weakestText = readablePairs.reduce((a, b) => (Math.abs(b.apca) < Math.abs(a.apca) ? b : a));

if (report) {
  for (const level of THEME_LEVELS) {
    const forLevel = results.filter((r) => r.level === level);
    const worst = Math.min(...forLevel.map((r) => r.ratio));
    const weakestReadable = forLevel
      .filter(isReadableTextPair)
      .reduce((a, b) => (Math.abs(b.apca) < Math.abs(a.apca) ? b : a));
    console.log(
      `\n${level}  —  ${forLevel.length} pairs, worst ${worst.toFixed(2)}:1, ` +
        `weakest readable Lc ${weakestReadable.apca.toFixed(0)} (${weakestReadable.pair})`,
    );
    for (const r of [...forLevel].sort((a, b) => a.ratio - b.ratio)) {
      console.log(`  ${r.passes ? ' ' : '!'} ${fmt(r)}`);
    }
  }
  console.log('\nselection devices — fill / edge must clear 3:1 on every level');
  for (const level of THEME_LEVELS) {
    const forLevel = devices.filter((r) => r.level === level && r.device !== 'surface pair');
    const worst = Math.min(...forLevel.map((r) => r.ratio));
    console.log(`  ${level}  worst ${worst.toFixed(2)}:1`);
  }
  console.log('\nRole -> Hue agreement — a Role must hold its declared Hue\'s value');
  for (const r of agreement) {
    const shown = r.expected === null ? r.detail : `${r.value} vs ${r.expected}`;
    console.log(`  ${r.passes ? ' ' : '!'} ${r.level.padEnd(9)} ${r.role.padEnd(18)} -> ${String(r.declared).padEnd(8)} ${shown}`);
  }
  console.log('\ntext hierarchy — APCA Lc of each tone, and the step from secondary down to muted (reported, not gated on default levels)');
  for (const s of hierarchy) {
    const { primary, secondary, muted } = s.lc;
    console.log(
      `    ${s.level.padEnd(9)} ${s.ground.padEnd(15)} primary ${primary.toFixed(0).padStart(3)}  ` +
        `secondary ${secondary.toFixed(0).padStart(3)}  muted ${muted.toFixed(0).padStart(3)}  step ${s.mutedStep.toFixed(0).padStart(3)}`,
    );
  }
  console.log('\nrestraint — ceilings and distances, the opposite of a floor');
  for (const r of restraint) console.log(`  ${r.passes ? ' ' : '!'} ${r.level.padEnd(9)} ${r.rule.padEnd(17)} ${r.detail}`);
  console.log('\nreader colour sets — the closest pair, as that reader sees it');
  for (const r of readerColors) console.log(`  ${r.passes ? ' ' : '!'} ${r.level.padEnd(9)} ${`${r.set} ${r.what}`.padEnd(19)} ${r.detail}`);
  console.log('\naccessibility mode — APCA |Lc| floors and text-hierarchy monotonicity (gated, ADR 0018)');
  const settings = [...new Set(readerApca.map((r) => r.setting))];
  for (const setting of settings) {
    for (const level of THEME_LEVELS) {
      const checks = readerApca.filter((r) => r.setting === setting && r.level === level);
      const hierarchyChecks = checks.filter((r) => r.kind === 'hierarchy');
      const apcaChecks = checks.filter((r) => r.kind === 'apca');
      const hierarchyOk = hierarchyChecks.every((r) => r.passes);
      const weakest = apcaChecks.reduce((a, b) => {
        const marginA = Math.abs(a.apca) - a.minimum;
        const marginB = Math.abs(b.apca) - b.minimum;
        if (marginB !== marginA) return marginB < marginA ? b : a;
        return Math.abs(b.apca) < Math.abs(a.apca) ? b : a;
      });
      const allPass = checks.every((r) => r.passes);
      console.log(
        `  ${allPass ? ' ' : '!'} ${level.padEnd(9)} ${setting.padEnd(28)} ` +
          `hierarchy ${hierarchyOk ? 'ok  ' : 'FAIL'}  ` +
          `weakest Lc ${weakest.apca.toFixed(0).padStart(4)} (min ${weakest.minimum})  ${weakest.pair}`,
      );
    }
  }
  console.log('\nsurface pairs — NOT a selection device (shown so nobody has to rediscover why)');
  for (const r of surfacePairs) {
    console.log(`  ${r.passes ? '!' : ' '} ${r.level.padEnd(9)} ${fmt(r)}`);
  }
  process.exit(0);
}

if (restraintFailures.length > 0) {
  console.error(`Restraint check failed — ${restraintFailures.length} of ${restraint.length}:\n`);
  for (const r of restraintFailures) console.error(`  ${r.level.padEnd(9)} ${r.rule}: ${r.detail}`);
  console.error('\nA Level can clear every minimum and still be too loud. Adjust it in src/theme/levels.ts.');
  process.exit(1);
}

if (readerFailures.length > 0 || readerColorFailures.length > 0 || readerApcaFailures.length > 0) {
  console.error('Reader settings check failed:\n');
  for (const r of readerFailures) console.error(`  ${r.level.padEnd(9)} ${r.setting}: ${fmt(r)}`);
  for (const r of readerColorFailures) console.error(`  ${r.level.padEnd(9)} ${r.set} ${r.what}: ${r.detail}`);
  for (const r of readerApcaFailures) console.error(`  ${r.level.padEnd(9)} ${r.setting}: ${r.pair} — ${r.detail}`);
  console.error('\nEach set is READER_COLORS in src/theme/levels.ts; contrast is applyHighContrast in src/theme/preferences.ts.');
  process.exit(1);
}

if (deviceFailures.length > 0) {
  console.error(
    `Selection-device check failed — ${deviceFailures.length} fill/edge pairs below ${deviceFailures[0].minimum}:1:\n`,
  );
  for (const r of deviceFailures.sort((a, b) => a.ratio - b.ratio)) {
    console.error(`  ${r.level.padEnd(9)} ${fmt(r)}`);
  }
  console.error('\nA selected tab marked with this accent would not read on that level.');
  process.exit(1);
}

if (surfacePairPasses.length > 0) {
  // Not a failure: a wider surface ramp is a legitimate design change. But it is
  // the one condition under which a surface-pair widget passes review on one
  // rung and disappears on another, so it is said out loud.
  console.warn('Note — a surface pair clears 3:1 on some level. Surfaces are for layering, not state;');
  console.warn('a component marking selection with them will read here and vanish on the others:');
  for (const r of surfacePairPasses) console.warn(`  ${r.level.padEnd(9)} ${fmt(r)}`);
}

if (agreementFailures.length > 0) {
  console.error(
    `Role -> Hue agreement failed — ${agreementFailures.length} of ${agreement.length} Roles disagree with the Hue they declare:\n`,
  );
  for (const r of agreementFailures) {
    if (r.expected === null) {
      console.error(`  ${r.level.padEnd(9)} ${r.role} is declared 'neutral' but ${r.detail}`);
    } else {
      console.error(`  ${r.level.padEnd(9)} ${r.role} is ${r.value}, but ${r.detail}`);
    }
  }
  console.error(
    '\nA Role and its Hue must be the same colour. Two values for one colour drift silently —',
  );
  console.error(
    'they can each clear their own floor, and if they are close they are invisible to a screenshot.',
  );
  console.error('Fix the Role in src/theme/levels.ts, or change what its `accentHue`/`intentHue` says.');
  process.exit(1);
}

if (failures.length > 0) {
  console.error(`Contrast check failed — ${failures.length} of ${results.length} pairs below minimum:\n`);
  for (const level of THEME_LEVELS) {
    const forLevel = failures.filter((r) => r.level === level);
    if (forLevel.length === 0) continue;
    console.error(`  ${level}`);
    for (const r of forLevel.sort((a, b) => a.ratio - b.ratio)) {
      console.error(`    ${fmt(r)}`);
    }
  }
  console.error('\nAdjust the level in src/theme/levels.ts, then run `pnpm tokens:build`.');
  process.exit(1);
}

console.log(
  `Contrast OK (${medium}) — ${results.length} pairs across ${THEME_LEVELS.length} levels, all at or above minimum; ` +
    `${devices.length - surfacePairs.length} selection devices clear ${devices[0].minimum}:1; ` +
    `${agreement.length} Roles agree with their declared Hue; ` +
    `Accessibility Mode clears WCAG, CVD separation, hierarchy monotonicity, and APCA |Lc| floors.`,
);
console.log(
  `APCA (reported, not gated on default levels) — weakest readable pair Lc ${weakestText.apca.toFixed(0)}: ` +
    `${weakestText.level} ${weakestText.pair}. \`--report\` for the full matrix and the text hierarchy.`,
);
