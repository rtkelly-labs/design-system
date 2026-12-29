#!/usr/bin/env node

// src/cli.ts
import process4 from "node:process";
import { THEME_LEVELS as THEME_LEVELS2 } from "@rtkelly-labs/design-system";

// src/lint.ts
import { TOKEN_RULES, scanRules } from "@rtkelly-labs/design-system";
var STATIC_RULES = [
  {
    id: "nondeterministic",
    label: "Value that changes between runs",
    /**
     * `new Date()` with no argument only — `new Date('2026-08-19')` is a fixed
     * point in time and is exactly the right way to write a report's date.
     */
    pattern: /\bnew Date\(\s*\)|\bDate\.now\(|\bMath\.random\(|\bperformance\.now\(|\brandomUUID\(/g,
    fix: 'Pass the value in as a prop, or write it as a literal. A report that differs on every run cannot be diffed to answer "did anything change".'
  },
  {
    id: "inert",
    label: "Behaviour that will not run",
    /**
     * `onClick={...}`, `onChange={...}` and the state hooks. `useMemo` and
     * `useId` are fine: both do their work during the render that we capture.
     *
     * Two details are load-bearing, and both were found by running this rule
     * over the package's own components and not believing the result. Rules
     * match a *trimmed* line, so the handler pattern must anchor on a word
     * boundary rather than whitespace — `onClick={` is at index 0 of any line
     * that starts with it, which is most of them. And a hook can be called with
     * an explicit type argument, so `useState<Record<string, boolean>>({})` has
     * no `(` after the name at all.
     */
    pattern: /\bon[A-Z]\w+=\{|\b(?:useState|useEffect|useLayoutEffect|useReducer)\s*[(<]/g,
    fix: "The output is static HTML with no client JS. Put the information in the document instead of behind a control \u2014 <details> gives collapsible sections with no script at all."
  }
];
var LABELS = new Map(
  [...TOKEN_RULES, ...STATIC_RULES].map((rule) => [rule.id, { label: rule.label, fix: rule.fix }])
);
function lintReport(source) {
  const of = (severity, rules) => scanRules(source, rules).map((finding) => {
    const rule = LABELS.get(finding.ruleId);
    return {
      severity,
      rule: finding.ruleId,
      label: rule?.label ?? finding.ruleId,
      fix: rule?.fix ?? "",
      line: finding.line,
      match: finding.match,
      text: finding.text
    };
  });
  return [...of("error", TOKEN_RULES), ...of("warning", STATIC_RULES)].sort(
    (a, b) => Number(b.severity === "error") - Number(a.severity === "error") || a.line - b.line
  );
}
function formatProblems(file, problems) {
  const byRule = /* @__PURE__ */ new Map();
  for (const problem of problems) {
    byRule.set(problem.rule, [...byRule.get(problem.rule) ?? [], problem]);
  }
  const blocks = [];
  for (const [, group] of byRule) {
    const first = group[0];
    blocks.push(
      `  ${first.severity === "error" ? "error" : "warn "}  ${first.label} (${group.length})
` + group.map((p) => `         ${file}:${p.line}  ${p.match}`).join("\n") + `
         \u2192 ${first.fix}`
    );
  }
  return blocks.join("\n\n");
}

// src/cli.ts
import path6 from "node:path";

// src/pdf.ts
import path from "node:path";
import { createRequire } from "node:module";
function pdfPathFor(htmlPath) {
  return htmlPath.replace(/\.html$/, ".pdf");
}
function resolvePlaywright(from, require_3 = createRequire(path.join(from, "noop.js"))) {
  try {
    return require_3("playwright");
  } catch (error) {
    throw new Error(
      "ds-report --pdf needs playwright, which is an optional peer dependency of this package, and the Chromium browser it drives:\n  pnpm add -D playwright && npx playwright install chromium\n\n" + String(error)
    );
  }
}
function overflowingUnits(result) {
  const limit = result.printableHeightPx;
  if (limit === null) return [];
  return result.units.map((unit) => ({ ...unit, overflowPx: Math.round(unit.heightPx - limit) })).filter((unit) => unit.overflowPx > 0).sort((a, b) => b.overflowPx - a.overflowPx);
}
function describeOverflow(result, paper) {
  if (result.expectedPages === null || result.pages <= result.expectedPages) return null;
  const culprits = overflowingUnits(result).map(
    (u) => `${u.label} (page ${u.index}) is ${Math.round(u.heightPx)}px, ${u.overflowPx}px over the ${Math.round(result.printableHeightPx)}px ${paper} printable height`
  ).join("; ");
  return `${path.basename(result.output)} printed ${result.pages} pages but its break rules declare ${result.expectedPages}` + (culprits ? `: ${culprits}` : " \u2014 no single page unit measures over, so look for a block split mid-page");
}
function countPdfPages(bytes) {
  return (Buffer.from(bytes).toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}
var MEASURE = `(() => {
  const forced = (v) => v === 'page' || v === 'always' || v === 'left' || v === 'right';
  const all = Array.from(document.body.querySelectorAll('*'));
  const units = all.filter((el) => {
    const cs = getComputedStyle(el);
    return forced(cs.breakAfter) || forced(cs.breakBefore);
  });
  // The run after the last break is a page too, though nothing marks it.
  const next = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (e.nextElementSibling) return e.nextElementSibling; return null; };
  const last = units[units.length - 1];
  if (last && forced(getComputedStyle(last).breakAfter) && next(last)) units.push(next(last));
  const label = (el, i) => {
    if (el.id) return el.id;
    const h = el.querySelector('h1, h2, h3');
    return (h && h.textContent.trim().slice(0, 48)) || 'Page ' + (i + 1);
  };
  let margin = null;
  for (const sheet of Array.from(document.styleSheets)) {
    let rules; try { rules = Array.from(sheet.cssRules); } catch { continue; }
    const walk = (list) => { for (const r of list) {
      if (r.type === CSSRule.PAGE_RULE && r.style.marginTop && r.style.marginBottom) margin = [r.style.marginTop, r.style.marginBottom, r.style.marginLeft || r.style.marginTop, r.style.marginRight || r.style.marginTop];
      else if (r.cssRules) walk(Array.from(r.cssRules));
    } };
    walk(rules);
  }
  const px = (len) => { const p = document.createElement('div'); p.style.cssText = 'position:absolute;visibility:hidden;height:' + len; document.body.appendChild(p); const h = p.getBoundingClientRect().height; p.remove(); return h; };
  const inch = px('1in');
  return {
    units: units.map((el, i) => ({ index: i + 1, label: label(el, i), heightPx: el.getBoundingClientRect().height,
      before: forced(getComputedStyle(el).breakBefore), after: forced(getComputedStyle(el).breakAfter),
      // Nothing renders below it: a break here starts no page.
      tail: el.getBoundingClientRect().bottom + scrollY >= document.documentElement.scrollHeight - 1 })),
    marginPx: margin ? margin.map(px) : null,
    inch,
  };
})()`;
async function htmlToPdf(htmlPath, { paper = "A4" } = {}) {
  const absolute = path.resolve(htmlPath);
  const { chromium } = resolvePlaywright(path.dirname(absolute));
  const executablePath = process.env.DS_REPORT_CHROMIUM || void 0;
  const browser = await chromium.launch(executablePath ? { executablePath } : void 0);
  try {
    const page = await browser.newPage();
    await page.goto(new URL(`file://${absolute}`).href, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.evaluate("document.fonts.ready");
    const paperWidthIn = paper === "A4" ? 210 / 25.4 : 8.5;
    const first = await page.evaluate(MEASURE);
    const sides = first.marginPx ? first.marginPx[2] + first.marginPx[3] : 0;
    await page.setViewportSize({ width: Math.round(paperWidthIn * first.inch - sides), height: 1123 });
    const measured = await page.evaluate(MEASURE);
    const output = pdfPathFor(absolute);
    const bytes = await page.pdf({
      path: output,
      format: paper,
      printBackground: true,
      preferCSSPageSize: true
    });
    const paperHeightIn = paper === "A4" ? 297 / 25.4 : 11;
    const printableHeightPx = measured.marginPx ? paperHeightIn * measured.inch - measured.marginPx[0] - measured.marginPx[1] : null;
    const { units } = measured;
    const breaks = units.filter((u) => u.after).length + units.filter((u) => u.before).length - (units.at(-1)?.after && units.at(-1)?.tail ? 1 : 0) - (units[0]?.before ? 1 : 0);
    const expectedPages = units.length === 0 ? null : breaks + 1;
    return {
      output,
      pages: countPdfPages(bytes),
      expectedPages,
      printableHeightPx,
      units: measured.units.map(({ index, label, heightPx }) => ({ index, label, heightPx }))
    };
  } finally {
    await browser.close();
  }
}

// src/render.ts
import { Buffer as Buffer2 } from "node:buffer";
import { readFile as readFile2, writeFile as writeFile2 } from "node:fs/promises";
import process3 from "node:process";
import path5 from "node:path";
import { createRequire as createRequire4 } from "node:module";

// src/candidates.ts
var CLASS_ATTRIBUTE = /\sclass=(?:"([^"]*)"|'([^']*)')/g;
var ESCAPED = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'" };
function extractCandidates(html) {
  const found = /* @__PURE__ */ new Set();
  for (const match of html.matchAll(CLASS_ATTRIBUTE)) {
    const value = (match[1] ?? match[2] ?? "").replace(/&(?:amp|lt|gt|quot|#x27);/g, (entity) => ESCAPED[entity]);
    for (const candidate of value.split(/\s+/)) {
      if (candidate) found.add(candidate);
    }
  }
  return [...found].sort();
}

// src/css.ts
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path2 from "node:path";
import { createRequire as createRequire2 } from "node:module";
var require_ = createRequire2(import.meta.url);
async function loadStylesheet(id, base) {
  const file = id.startsWith(".") ? path2.resolve(base, id) : (
    // `@import "tailwindcss"` names a package whose stylesheet is not its
    // main entry, so it cannot go through the generic branch below.
    id === "tailwindcss" ? require_.resolve("tailwindcss/index.css") : require_.resolve(id, { paths: [base] })
  );
  return { path: file, base: path2.dirname(file), content: await readFile(file, "utf8") };
}
async function loadModule(id, base) {
  const file = id.startsWith(".") ? path2.resolve(base, id) : require_.resolve(id, { paths: [base] });
  const loaded = await import(file);
  return { path: file, base: path2.dirname(file), module: loaded.default ?? loaded };
}
var TYPOGRAPHY_PLUGIN = /^@plugin\s+["']@tailwindcss\/typography["'];?\s*$/m;
function hasTypographyPlugin(base) {
  try {
    require_.resolve("@tailwindcss/typography", { paths: [base] });
    return true;
  } catch {
    return false;
  }
}
var FONT_FACE = /@font-face\s*\{[^}]*\}/g;
function inlineFonts(css, base) {
  if (!css.includes("@font-face")) return css;
  return css.replace(FONT_FACE, (block) => {
    const woff2 = /url\((['"]?)(\.[^)'"]*?\.woff2)\1\)/.exec(block)?.[2];
    if (!woff2 || !/-latin-(?!ext)/.test(woff2)) return "";
    const data = readFileSync(path2.resolve(base, woff2)).toString("base64");
    return block.replace(
      /src:[^;]*;/,
      `src: url(data:font/woff2;base64,${data}) format('woff2');`
    );
  });
}
function inlineOwnFonts(css, base, text) {
  const points = new Set([...text ?? ""].map((c) => c.codePointAt(0)));
  const used = (range) => text === void 0 || range.split(",").some((part) => {
    const [lo, hi = lo] = part.trim().replace(/^U\+/i, "").split("-").map((h) => parseInt(h, 16));
    for (const point of points) if (point >= lo && point <= hi) return true;
    return false;
  });
  return css.replace(FONT_FACE, (block) => {
    const file = /url\((['"]?)(\.\/fonts\/[^)'"]*?\.woff2)\1\)/.exec(block)?.[2];
    if (!file) return block;
    const range = /unicode-range:\s*([^;]*);/.exec(block)?.[1];
    if (range && !used(range)) return "";
    const data = readFileSync(path2.resolve(base, file)).toString("base64");
    return block.replace(/src:[^;]*;/, `src: url(data:font/woff2;base64,${data}) format('woff2');`);
  });
}
async function createReportCssCompiler({
  entry
}) {
  const { compile } = await import("tailwindcss");
  const base = path2.dirname(entry);
  const notes = [];
  const typography = hasTypographyPlugin(base);
  if (!typography) {
    notes.push(
      "@tailwindcss/typography is not installed, so the prose layer was skipped. Install it if this report renders <Prose> or Markdown; otherwise ignore this."
    );
  }
  const resolve = async (id, from) => {
    const sheet = await loadStylesheet(id, from);
    const content = inlineFonts(sheet.content, sheet.base);
    return typography ? { ...sheet, content } : { ...sheet, content: content.replace(TYPOGRAPHY_PLUGIN, "") };
  };
  let source = await readFile(entry, "utf8");
  if (!typography) source = source.replace(TYPOGRAPHY_PLUGIN, "");
  const compiler = await compile(source, { base, loadStylesheet: resolve, loadModule });
  return {
    build: (candidates, text) => inlineOwnFonts(compiler.build([...candidates]), base, text),
    notes
  };
}

// src/markup.ts
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path3 from "node:path";
import { pathToFileURL } from "node:url";
var CJS_INTEROP = "import { createRequire as __ds_cr } from 'node:module';const require = __ds_cr(import.meta.url);";
function wrapper(input, designSystem2) {
  return `
    import { createElement, isValidElement } from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import * as report from ${JSON.stringify(input)};
    export function render(props) {
      const exported = report;
      const target = exported.default ?? exported.Report;
      if (!target) {
        throw new Error(
          ${JSON.stringify(input)} + ' has no default export. A report module must default-export a component.',
        );
      }
      return renderToStaticMarkup(
        isValidElement(target) ? target : createElement(target, props),
      );
    }
    export const designSystem = ${JSON.stringify(designSystem2)};
  `;
}
async function renderMarkup({
  input,
  designSystemEntry,
  props = {}
}) {
  const { build } = await import("esbuild");
  const scratch = await mkdtemp(path3.join(tmpdir(), "ds-report-"));
  const outfile = path3.join(scratch, "report.mjs");
  try {
    await build({
      stdin: { contents: wrapper(input, designSystemEntry), resolveDir: path3.dirname(input), loader: "ts" },
      outfile,
      bundle: true,
      format: "esm",
      platform: "node",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      alias: { "@rtkelly-labs/design-system": designSystemEntry },
      // A report is styled by utilities in its TSX; a stylesheet an imported
      // module pulls in has no meaning in this pipeline and must not fail it.
      loader: { ".css": "empty" },
      banner: { js: CJS_INTEROP },
      logLevel: "silent"
    });
    const module_ = await import(pathToFileURL(outfile).href);
    return module_.render(props);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

// src/shell.ts
var ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
};
function escapeText(value) {
  return value.replace(/[&<>"]/g, (char) => ESCAPES[char]);
}
function documentShell({ body, css, theme, title }) {
  return `<!doctype html>
<html lang="en" data-theme="${theme}" class="${theme}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeText(title)}</title>
    <style>
${css}
    </style>
  </head>
  <body>
${body}
  </body>
</html>
`;
}

// src/typecheck.ts
import { spawn } from "node:child_process";
import { access, mkdtemp as mkdtemp2, rm as rm2, writeFile } from "node:fs/promises";
import { createRequire as createRequire3 } from "node:module";
import path4 from "node:path";
import process2 from "node:process";
var require_2 = createRequire3(import.meta.url);
var CHECKERS = [{ name: "tsc", pkg: "typescript", bin: "tsc" }];
function findChecker(from) {
  for (const candidate of CHECKERS) {
    try {
      const manifest = require_2.resolve(`${candidate.pkg}/package.json`, { paths: [from] });
      const declared = require_2(manifest).bin?.[candidate.bin];
      if (!declared) continue;
      return { name: candidate.name, script: path4.resolve(path4.dirname(manifest), declared) };
    } catch {
    }
  }
  return void 0;
}
async function nearestTsconfig(dir) {
  let current = dir;
  for (; ; ) {
    const candidate = path4.join(current, "tsconfig.json");
    try {
      await access(candidate);
      return candidate;
    } catch {
      const parent = path4.dirname(current);
      if (parent === current) return void 0;
      current = parent;
    }
  }
}
async function writeConfig(inputs, directory) {
  const base = await nearestTsconfig(path4.dirname(inputs[0]));
  const config = {
    ...base ? { extends: base } : {},
    compilerOptions: {
      noEmit: true,
      strict: true,
      jsx: "react-jsx",
      module: "esnext",
      moduleResolution: "bundler",
      target: "es2022",
      esModuleInterop: true,
      // The report is what is being checked; a consumer's whole dependency tree
      // is not this check's business, and reading it is most of the runtime.
      skipLibCheck: true
    },
    files: inputs.map((input) => path4.resolve(input)),
    include: []
  };
  const file = path4.join(directory, "tsconfig.json");
  await writeFile(file, JSON.stringify(config, null, 2), "utf8");
  return file;
}
async function typecheckReports(inputs) {
  const first = path4.resolve(inputs[0]);
  const checker = findChecker(path4.dirname(first));
  if (!checker) return { checker: "none", diagnostics: "", ok: true };
  const scratch = await mkdtemp2(path4.join(path4.dirname(first), ".ds-report-tsc-"));
  try {
    const config = await writeConfig(inputs, scratch);
    const { code, text } = await new Promise((resolve) => {
      const child = spawn(process2.execPath, [checker.script, "--project", config], {
        cwd: path4.dirname(first),
        stdio: ["ignore", "pipe", "pipe"]
      });
      let text2 = "";
      child.stdout.on("data", (chunk) => text2 += chunk);
      child.stderr.on("data", (chunk) => text2 += chunk);
      child.on("close", (status) => resolve({ code: status, text: text2 }));
    });
    return {
      checker: checker.name,
      // Diagnostics come out relative to the scratch directory the config lives
      // in. Rewriting them to the report's own directory is what makes an error
      // clickable in an editor.
      diagnostics: text.replaceAll(`${path4.basename(scratch)}${path4.sep}..${path4.sep}`, ""),
      ok: code === 0
    };
  } finally {
    await rm2(scratch, { recursive: true, force: true });
  }
}

// src/render.ts
import { THEME_LEVELS } from "@rtkelly-labs/design-system";
function designSystem(from) {
  const require_3 = createRequire4(path5.join(from, "noop.js"));
  const fail = (error) => {
    throw new Error(
      `Could not resolve @rtkelly-labs/design-system from ${from}. A report is rendered against the copy its own project installs, so it must be a dependency there:
  pnpm add @rtkelly-labs/design-system

${String(error)}`
    );
  };
  try {
    return {
      entry: require_3.resolve("@rtkelly-labs/design-system"),
      styles: require_3.resolve("@rtkelly-labs/design-system/styles.css")
    };
  } catch (error) {
    return fail(error);
  }
}
function defaultOutputFor(input, theme, themeCount) {
  const base = input.replace(/\.tsx?$/, "");
  return themeCount > 1 ? `${base}.${theme}.html` : `${base}.html`;
}
function assertLadder(themes) {
  for (const theme of themes) {
    if (!THEME_LEVELS.includes(theme)) {
      throw new Error(
        `Unknown theme level "${theme}". Expected one of: ${THEME_LEVELS.join(", ")}.`
      );
    }
  }
}
async function lintOrThrow(input, enabled, strict) {
  const problems = enabled ? lintReport(await readFile2(input, "utf8")) : [];
  const blocking = problems.filter((p) => strict || p.severity === "error");
  if (blocking.length > 0) {
    throw new Error(
      `${path5.basename(input)} breaks ${blocking.length} design system rule(s):

${formatProblems(path5.relative(process3.cwd(), input), blocking)}`
    );
  }
  return problems.filter((p) => p.severity === "warning");
}
async function renderReports({
  inputs,
  themes = ["sketch"],
  outputFor = defaultOutputFor,
  title,
  props,
  strict = false,
  lint = true,
  typecheck = true
}) {
  assertLadder(themes);
  if (themes.length === 0) throw new Error("At least one theme level is required.");
  if (inputs.length === 0) throw new Error("At least one report file is required.");
  const absolute = inputs.map((input) => path5.resolve(input));
  const notes = [];
  const warnings = /* @__PURE__ */ new Map();
  for (const input of absolute) {
    warnings.set(input, await lintOrThrow(input, lint, strict));
  }
  if (typecheck) {
    const checked = await typecheckReports(absolute);
    if (!checked.ok) {
      throw new Error(`${checked.checker} rejected the report:

${checked.diagnostics}`);
    }
    if (checked.checker === "none") {
      notes.push(
        "No TypeScript compiler resolved from the report, so it was not typechecked. Install typescript, or @typescript/native-preview for a faster check."
      );
    }
  }
  const { entry, styles } = designSystem(path5.dirname(absolute[0]));
  const compiler = await createReportCssCompiler({ entry: styles });
  const results = [];
  for (const input of absolute) {
    const body = await renderMarkup({ input, designSystemEntry: entry, props });
    const candidates = extractCandidates(body);
    const css = compiler.build(candidates, body);
    for (const theme of themes) {
      const html = documentShell({
        body,
        css,
        theme,
        title: title ?? path5.basename(input, path5.extname(input))
      });
      const output = path5.resolve(outputFor(input, theme, themes.length));
      await writeFile2(output, html, "utf8");
      results.push({
        input,
        output,
        theme,
        html,
        candidates: candidates.length,
        bytes: Buffer2.byteLength(html),
        warnings: warnings.get(input) ?? [],
        notes: [...notes, ...compiler.notes]
      });
    }
  }
  return results;
}

// src/cli.ts
var USAGE = `ds-report \u2014 render a TSX report to one self-contained HTML file

  ds-report <report.tsx> [more.tsx ...] [options]

Options
  -o, --output <file>   Where to write. Single input and single level only.
                        Default: the input with an .html extension, suffixed
                        with the level when more than one is asked for.
  -t, --theme <levels>  Comma-separated rungs: ${THEME_LEVELS2.join(" | ")}.
                        Default: sketch. Several levels cost one render, not two.
      --title <text>    Document <title>. Default: the input's filename.
      --pdf             Also emit <name>[.level].pdf beside each HTML, printing
                        the finished document through headless Chromium under
                        print media. Needs playwright as a devDependency and a
                        downloaded Chromium \u2014 it is an optional peer.
      --paper <size>    A4 (default) or Letter. Read with --pdf: the page's own
                        @page rule wins over the format when it declares one.
      --strict          Treat lint warnings and --pdf page overflow as errors.
                        Use this in CI.
      --no-lint         Skip the design system lint. For files you did not write.
      --no-typecheck    Skip the type check. It is on by default.
  -h, --help            This text.

The report is linted against this system's own rules and then typechecked with
your own TypeScript before it renders. See AGENTS.md.

The report must default-export a React component. Compose it from
@rtkelly-labs/design-system \u2014 ReportDocument and ReportSection are the frame.
`;
function parse(argv) {
  const parsed = {
    inputs: [],
    pdf: false,
    paper: "A4",
    strict: false,
    lint: true,
    typecheck: true,
    help: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (value === void 0 || value.startsWith("-")) throw new Error(`${argument} needs a value.`);
      index += 1;
      return value;
    };
    switch (argument) {
      case "-o":
      case "--output":
        parsed.output = next();
        break;
      case "-t":
      case "--theme":
        parsed.theme = next();
        break;
      case "--title":
        parsed.title = next();
        break;
      case "--pdf":
        parsed.pdf = true;
        break;
      case "--paper": {
        const value = next();
        if (value !== "A4" && value !== "Letter") {
          throw new Error(`--paper must be A4 or Letter, not "${value}".`);
        }
        parsed.paper = value;
        break;
      }
      case "--strict":
        parsed.strict = true;
        break;
      case "--no-lint":
        parsed.lint = false;
        break;
      case "--no-typecheck":
        parsed.typecheck = false;
        break;
      case "-h":
      case "--help":
        parsed.help = true;
        break;
      default:
        if (argument.startsWith("-")) throw new Error(`Unknown option ${argument}.`);
        parsed.inputs.push(argument);
    }
  }
  return parsed;
}
function explain(error) {
  const message = error instanceof Error ? error.message : String(error);
  const missing = /Cannot find (?:package|module) '(esbuild|tailwindcss)'/.exec(message);
  if (missing) {
    return `ds-report needs ${missing[1]}, which is an optional peer dependency of this package.
  pnpm add -D esbuild tailwindcss`;
  }
  return message;
}
async function main(argv) {
  const options = parse(argv);
  if (options.help || options.inputs.length === 0) {
    process4.stdout.write(USAGE);
    process4.exitCode = options.inputs.length > 0 ? 0 : 1;
    return;
  }
  const themes = options.theme?.split(",").map((t) => t.trim()) ?? ["sketch"];
  if (options.output && (options.inputs.length > 1 || themes.length > 1)) {
    throw new Error("--output names one file, so it cannot be used with several inputs or levels.");
  }
  const results = await renderReports({
    inputs: options.inputs,
    themes,
    outputFor: options.output ? () => options.output : void 0,
    title: options.title,
    strict: options.strict,
    lint: options.lint,
    typecheck: options.typecheck
  });
  for (const note of results[0]?.notes ?? []) {
    process4.stderr.write(`  note   ${note}

`);
  }
  const reported = /* @__PURE__ */ new Set();
  for (const result of results) {
    if (result.warnings.length === 0 || reported.has(result.input)) continue;
    reported.add(result.input);
    process4.stderr.write(
      `${formatProblems(path6.relative(process4.cwd(), result.input), result.warnings)}

  (--strict makes these fail)

`
    );
  }
  const pdfs = [];
  const overflows = [];
  if (options.pdf) {
    for (const result of results) {
      const printed = await htmlToPdf(result.output, { paper: options.paper });
      pdfs.push(printed.output);
      const overflow = describeOverflow(printed, options.paper);
      if (overflow) overflows.push(overflow);
    }
  }
  for (const message of overflows) {
    process4.stderr.write(`  ${options.strict ? "error  " : "warning"} page overflow: ${message}

`);
  }
  for (const result of results) {
    process4.stdout.write(
      `${result.output}  ${(result.bytes / 1024).toFixed(1)}kB, ${result.candidates} utilities
`
    );
  }
  for (const pdf of pdfs) {
    process4.stdout.write(`${pdf}
`);
  }
  if (options.strict && overflows.length > 0) process4.exitCode = 1;
}
main(process4.argv.slice(2)).catch((error) => {
  process4.stderr.write(`ds-report: ${explain(error)}
`);
  process4.exitCode = 1;
});
