/**
 * test/guardrails.test.mjs
 *
 * Verifies that the guardrail mechanisms and checks propagate properly
 * and reliably detect agent errors while permitting valid escape hatches.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixtureDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(fixtureDir, '../..');
const checkScript = path.resolve(repoRoot, 'scripts/check-design-system-guardrails.mjs');

let passedTests = 0;
let totalTests = 0;

function runAudit(target = fixtureDir) {
  try {
    const stdout = execSync(`node "${checkScript}" --target "${target}" --json`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return JSON.parse(stdout);
  } catch (err) {
    if (err.stdout) {
      try {
        return JSON.parse(err.stdout);
      } catch {
        // Fall through
      }
    }
    throw err;
  }
}

function assert(condition, description) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${description}`);
  } else {
    console.error(`  ✗ ${description}`);
    throw new Error(`Test assertion failed: ${description}`);
  }
}

console.log('='.repeat(70));
console.log('  RUNNING DESIGN SYSTEM GUARDRAILS TEST SUITE');
console.log('='.repeat(70));

// Test 1: Compliant Baseline
console.log('\n[Scenario 1] Compliant Test Application Baseline');
{
  const result = runAudit(fixtureDir);
  assert(result.passed === true, 'Baseline app passes all guardrail checks');
  assert(result.violations.length === 0, 'Zero violations in compliant app');
  assert(result.checks.packageScope.status === 'PASS', 'Package scope is valid (@umbound/design-system)');
  assert(result.checks.filesystemLsLint.status === 'PASS', '.ls-lint.yml enforces .css: exists:0');
  assert(result.checks.cssConfinement.status === 'PASS', 'Stylesheets confined to entrypoints or escape hatches');
  assert(result.checks.codeGuardrails.status === 'PASS', 'Zero negative guardrail violations');
}

// Test 2: Rogue CSS Injection Catch
console.log('\n[Scenario 2] Catch Rogue Ad-Hoc CSS File Injection');
{
  const rogueCssPath = path.join(fixtureDir, 'src/components/ButtonOverride.css');
  fs.mkdirSync(path.dirname(rogueCssPath), { recursive: true });
  fs.writeFileSync(rogueCssPath, '.btn { border-radius: 8px; background: red; }');

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit correctly fails on rogue .css creation');
    const cssViolation = result.violations.find((v) => v.type === 'CSS_CONFINEMENT');
    assert(!!cssViolation, 'CSS_CONFINEMENT violation reported');
    assert(cssViolation.file.includes('ButtonOverride.css'), 'Identifies the offending CSS file');
    assert(cssViolation.message.includes('Ad-hoc CSS file detected'), 'Provides clear agent remediation guidance');
  } finally {
    fs.unlinkSync(rogueCssPath);
  }
}

// Test 3: Banned Border Radius Catch
console.log('\n[Scenario 3] Catch Banned Border Radius (rounded-md)');
{
  const testFile = path.join(fixtureDir, 'src/TempCard.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\nexport const TempCard = () => <div className="p-4 rounded-md bg-surface-raised">Card</div>;\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit correctly fails when rounded-* is used');
    const roundedViolation = result.violations.find((v) => v.type === 'ROUNDED-CORNERS');
    assert(!!roundedViolation, 'ROUNDED-CORNERS violation reported');
    assert(roundedViolation.matchedText === 'rounded-md', 'Matches the exact offending class');
    assert(roundedViolation.message.includes('Zero border-radius'), 'Guidance explains brutalist zero-radius rule');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 4: Banned Raw Palette Color Catch
console.log('\n[Scenario 4] Catch Banned Raw Palette Colors (bg-blue-500)');
{
  const testFile = path.join(fixtureDir, 'src/TempColor.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\nexport const TempColor = () => <div className="bg-blue-500 text-white">Alert</div>;\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit correctly fails on raw Tailwind palette color');
    const colorViolation = result.violations.find((v) => v.type === 'RAW-PALETTE-COLORS');
    assert(!!colorViolation, 'RAW-PALETTE-COLORS violation reported');
    assert(colorViolation.matchedText === 'bg-blue-500', 'Matches bg-blue-500');
    assert(colorViolation.message.includes('semantic tokens'), 'Guidance instructs to use semantic tokens');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 5: Unannotated Linter Disable Catch
console.log('\n[Scenario 5] Catch Unannotated Linter Disable (Missing ESCAPE_HATCH explanation)');
{
  const testFile = path.join(fixtureDir, 'src/TempDisable.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\n/* eslint-disable shadcn/no-arbitrary-values */\nexport const TempDisable = () => <div className="h-[200px]">Test</div>;\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit correctly fails on unannotated eslint-disable');
    const disableViolation = result.violations.find((v) => v.type === 'UNANNOTATED_DISABLE');
    assert(!!disableViolation, 'UNANNOTATED_DISABLE violation reported');
    assert(disableViolation.message.includes('-- ESCAPE_HATCH'), 'Guidance demands ESCAPE_HATCH annotation');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 6: Valid Escape Hatch with Annotation Passes
console.log('\n[Scenario 6] Valid Escape Hatch with Structured Annotation is Permitted');
{
  const testFile = path.join(fixtureDir, 'src/TempValidHatch.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\n// eslint-disable-next-line shadcn/no-arbitrary-values -- ESCAPE_HATCH(webgl): Fixed pixel dimension required\nexport const TempValidHatch = () => <div className="h-[200px]">Test</div>;\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === true, 'Audit passes when ESCAPE_HATCH explanation is provided');
    assert(result.violations.length === 0, 'Zero violations for annotated escape hatch');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 7: Catch Banned dlx in scripts
console.log('\n[Scenario 7] Catch Banned dlx Usage in package.json');
{
  const pkgPath = path.join(fixtureDir, 'package.json');
  const originalPkg = fs.readFileSync(pkgPath, 'utf8');
  const parsed = JSON.parse(originalPkg);
  parsed.scripts['lint:bad'] = 'pnpm dlx @ls-lint/ls-lint';
  fs.writeFileSync(pkgPath, JSON.stringify(parsed, null, 2));

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit correctly fails on banned dlx usage');
    const dlxViolation = result.violations.find((v) => v.type === 'BANNED_DLX_USAGE');
    assert(!!dlxViolation, 'BANNED_DLX_USAGE violation reported');
    assert(dlxViolation.message.includes('pnpm dlx is banned'), 'Guidance instructs to use local script instead of dlx');
  } finally {
    fs.writeFileSync(pkgPath, originalPkg);
  }
}

// Test 8: Limit SVG exception to matched utility
console.log('\n[Scenario 8] Limit SVG Exception to Matched Utility');
{
  const testFile = path.join(fixtureDir, 'src/TempSvgMix.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\nexport const TempSvgMix = () => <button className="[&_svg]:size-4 rounded-md">Icon</button>;\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit fails when rounded-* accompanies SVG utility');
    const roundedViolation = result.violations.find((v) => v.type === 'ROUNDED-CORNERS');
    assert(!!roundedViolation, 'ROUNDED-CORNERS violation reported despite [&_svg]');
    assert(roundedViolation.matchedText === 'rounded-md', 'Matches rounded-md');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 9: Reject Unapproved CSS Paths Even If Basename Matches
console.log('\n[Scenario 9] Catch CSS in Unapproved Path');
{
  const testCssPath = path.join(fixtureDir, 'src/components/styles.css');
  fs.mkdirSync(path.dirname(testCssPath), { recursive: true });
  fs.writeFileSync(testCssPath, '.test { color: red; }');

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit fails on unapproved CSS path');
    const cssViolation = result.violations.find((v) => v.type === 'CSS_CONFINEMENT');
    assert(!!cssViolation, 'CSS_CONFINEMENT violation reported for unapproved styles.css');
  } finally {
    fs.unlinkSync(testCssPath);
  }
}

// Test 10: Catch Multi-Line Inline Styles with Appearance Properties
console.log('\n[Scenario 10] Catch Multi-line Inline Styles');
{
  const testFile = path.join(fixtureDir, 'src/TempMultiLineStyle.tsx');
  fs.writeFileSync(
    testFile,
    `import React from 'react';\nexport const TempMultiLineStyle = () => (\n  <div\n    style={{\n      backgroundColor: '#f43f5e',\n    }}\n  >\n    Multi\n  </div>\n);\n`
  );

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit fails on multi-line inline style with background');
    const styleViolation = result.violations.find((v) => v.type === 'INLINE-STYLES');
    assert(!!styleViolation, 'INLINE-STYLES violation reported for multi-line block');
  } finally {
    fs.unlinkSync(testFile);
  }
}

// Test 11: Missing Package Scope Dependency Fails
console.log('\n[Scenario 11] Catch Missing Package Scope Dependency');
{
  const pkgPath = path.join(fixtureDir, 'package.json');
  const originalPkg = fs.readFileSync(pkgPath, 'utf8');
  const parsed = JSON.parse(originalPkg);
  delete parsed.dependencies['@umbound/design-system'];
  fs.writeFileSync(pkgPath, JSON.stringify(parsed, null, 2));

  try {
    const result = runAudit(fixtureDir);
    assert(result.passed === false, 'Audit fails when @umbound/design-system is missing');
    const scopeViolation = result.violations.find((v) => v.type === 'PACKAGE_SCOPE');
    assert(!!scopeViolation, 'PACKAGE_SCOPE violation reported for missing dependency');
  } finally {
    fs.writeFileSync(pkgPath, originalPkg);
  }
}

// Audits the fixture with some files added or replaced, then puts it back.
function auditWith(files) {
  const originals = new Map();
  const createdDirs = [];
  try {
    for (const [name, content] of Object.entries(files)) {
      const file = path.join(fixtureDir, name);
      originals.set(file, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
      const created = fs.mkdirSync(path.dirname(file), { recursive: true });
      if (created) createdDirs.push(created);
      fs.writeFileSync(file, content);
    }
    return runAudit(fixtureDir);
  } finally {
    for (const [file, content] of originals) {
      if (content === null) fs.unlinkSync(file);
      else fs.writeFileSync(file, content);
    }
    for (const dir of createdDirs) fs.rmSync(dir, { recursive: true });
  }
}

const fixtureFile = (name) => fs.readFileSync(path.join(fixtureDir, name), 'utf8');
const component = (jsx) => `export const Temp = () => ${jsx};\n`;
const matches = (result, type) =>
  result.violations.filter((v) => v.type === type).map((v) => v.matchedText);

console.log('\n[Scenario 12] Hex Colours, Not Links or Issue Numbers');
{
  for (const jsx of [
    `<i color="#fff" />`,
    `<i color='#000' />`,
    `<i className="text-[#f43f5e]" />`,
    `<i className="shadow-[2px_2px_0_#000]" />`,
    `<i title="1px solid #333" />`,
  ]) {
    const found = matches(auditWith({ 'src/Temp.tsx': component(jsx) }), 'RAW-HEX-COLORS');
    assert(found.length === 1, `Reports the colour in ${jsx}`);
  }
  for (const jsx of [
    `<a href="#add" />`,
    `<a href={'#add'} />`,
    `<Link to="/page#add" />`,
    `<rect mask="url(#fade)" />`,
    `<p>Closes #247 (#306)</p>`,
  ]) {
    const result = auditWith({ 'src/Temp.tsx': component(jsx) });
    assert(result.passed, `Permits ${jsx}`);
  }
}

console.log('\n[Scenario 13] Palette Colours on Every Colour Utility');
{
  for (const name of ['fill-red-500', 'stroke-blue-700', 'ring-pink-300', 'border-t-zinc-900', 'from-sky-50']) {
    const result = auditWith({ 'src/Temp.tsx': component(`<i className="${name}" />`) });
    assert(matches(result, 'RAW-PALETTE-COLORS').includes(name), `Reports ${name}`);
  }
  const result = auditWith({ 'src/Temp.tsx': component('<i className="fill-current stroke-2 ring-accent-primary" />') });
  assert(result.passed, 'Permits role tokens and widths on the same utilities');
}

console.log('\n[Scenario 14] An Escape Hatch Needs an Explanation');
{
  const annotated = (reason) =>
    `export const Temp = () => (\n  <div>\n    {/* ESCAPE_HATCH(webgl):${reason}*/}\n    <i className="h-[200px]" />\n  </div>\n);\n`;
  for (const reason of ['', ' ', ' -- ']) {
    const result = auditWith({ 'src/Temp.tsx': annotated(reason) });
    assert(!result.passed, `Rejects the explanation "${reason}"`);
  }
  assert(auditWith({ 'src/Temp.tsx': annotated(' fixed viewport ') }).passed, 'Accepts a written explanation');
}

console.log('\n[Scenario 15] Inline Styles Are Read One Attribute at a Time');
{
  const layoutOnly = component(`<i style={{ width: 4 }} title="border">{[{ a: { color: 1 }}]}</i>`);
  assert(auditWith({ 'src/Temp.tsx': layoutOnly }).passed, 'A layout style does not run on into later code');
  const second = component(`<b style={{ width: 4 }}><i style={{ color: 'red' }} /></b>`);
  const found = matches(auditWith({ 'src/Temp.tsx': second }), 'INLINE-STYLES');
  assert(found.length === 1 && found[0].includes("color: 'red'"), 'Reports the attribute that sets the appearance');
}

console.log('\n[Scenario 16] Build Output Is Skipped by Directory Name Only');
{
  const bad = component('<i className="rounded-md" />');
  assert(!auditWith({ 'src/distribution/Temp.tsx': bad }).passed, 'Scans src/distribution');
  assert(auditWith({ 'deploy-output/Temp.tsx': bad, 'deploy-output/a.css': '' }).passed, 'Skips deploy-output');
}

console.log('\n[Scenario 17] Dependency Declarations');
{
  const pkg = JSON.parse(fixtureFile('package.json'));
  const withDs = (spec) => ({
    'package.json': JSON.stringify({ ...pkg, dependencies: { '@umbound/design-system': spec } }),
  });
  assert(auditWith(withDs('file:temp/design-system.tgz')).passed, 'Accepts a packed archive');
  assert(!auditWith(withDs('file:../design-system')).passed, 'Rejects a file: directory');
  assert(!auditWith(withDs('link:../design-system.tgz')).passed, 'Rejects a link:');
  for (const legacy of ['@rtkelly-labs/design-system', '@rtkelly13/design-system']) {
    const both = { ...pkg, dependencies: { ...pkg.dependencies, [legacy]: '^0.20.0' } };
    const messages = auditWith({ 'package.json': JSON.stringify(both) }).violations.map((v) => v.message);
    assert(messages.some((m) => m.includes(`"${legacy}"`) && m.includes('@umbound/design-system')), `Names the new package for ${legacy}`);
  }

  const { devDependencies, ...rest } = pkg;
  const asPeer = { 'package.json': JSON.stringify({ ...rest, peerDependencies: devDependencies }) };
  const types = auditWith(asPeer).violations.map((v) => v.type);
  assert(types.includes('LSLINT_DEV_DEPENDENCY'), 'Rejects ls-lint outside devDependencies');
}

console.log('\n[Scenario 18] .ls-lint.yml Is the Only CSS Allowlist');
{
  const config = fixtureFile('.ls-lint.yml');
  const governance = (yml) =>
    auditWith({ '.ls-lint.yml': yml }).violations.some((v) => v.type === 'FILESYSTEM_GOVERNANCE');
  assert(governance(config.replace('\n  .css: exists:0', '')), 'Rejects a config with no root ban');
  assert(governance(config.replace('\n    .css: exists:0', '')), 'Rejects a config with no "**" ban');
  assert(governance(config.replace('"**":', '"src/components":')), 'Rejects a ban on one directory only');
  assert(governance(config.replaceAll('exists:0', 'exists: 0')), 'Rejects "exists: 0", which ls-lint cannot parse');

  for (const file of ['src/globals.css', 'src/app/globals.css', 'src/other/escape-hatches/a.css']) {
    const result = auditWith({ [file]: '' });
    assert(result.violations.some((v) => v.file === file), `Reports ${file}, which the config does not name`);
  }
  assert(auditWith({ 'src/styles/escape-hatches/deep/a.css': '' }).passed, 'Accepts a file under an ignored glob');
}

console.log('\n' + '='.repeat(70));
console.log(`  ALL ${passedTests}/${totalTests} GUARDRAIL PROPAGATION TESTS PASSED CLEANLY!`);
console.log('='.repeat(70));
