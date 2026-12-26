# Design System Guardrails & Agent Steering Contract

> **Target Package:** `@rtkelly-labs/design-system`  
> **Status:** Estate Standard  
> **Enforcement Engines:** `ls-lint` (Filesystem), `check-design-system-guardrails` (audit script, run by hand). Proposed, not installed: `@shadcn/lint` & ESLint (AST & Semantic)

This document defines the automated guardrails that prevent UI erosion and style drift when autonomous coding agents (Claude Code, Cursor, Codex, Google Stitch) implement frontend features across the `@rtkelly-labs` estate (`rig`, `blog`, `hearth`, `ynab-budget-companion`, `docs`, `design-system`).

---

## 1. Where the rules are

The design rules are in [`DESIGN.md`](../packages/design-system/DESIGN.md) and are not repeated here.
This page is how a repository is made to follow them. Section 5 lists what the audit script checks.

A repository depends on `@rtkelly-labs/design-system` from npm. It never uses a legacy scope
(`@rtkelly13/design-system`) or a relative link (`file:../../...`). A packed archive
(`file:temp/design-system.tgz`) is allowed: it installs what npm would.

---

## 2. Guardrail 1: Outright Ban on `.css` Files via `ls-lint`

### Why `ls-lint`?
When an AI agent is asked to build a custom component, its default instinct is to create `ComponentName.css` or dump ad-hoc rules into `index.css`/`App.css`. This quickly introduces un-tokenized CSS, custom border radii, and styling drift.

`ls-lint` is a fast static Go binary that inspects the filesystem in under 15 milliseconds.

> [!IMPORTANT]
> **No `dlx` policy:** Running via `pnpm dlx` is strictly prohibited across the estate due to cold network roundtrips, floating untracked versions, and CI delays. Every consuming repository MUST declare `@ls-lint/ls-lint` in its own `devDependencies` and invoke it via `"lint:fs": "ls-lint"` or `pnpm exec ls-lint`.

### Configuration (`.ls-lint.yml`)
Every consumer repository enforces a closed allowlist that bans `.css` files across the repository, with exceptions granted only to the single designated entrypoint:

```yaml
# .ls-lint.yml
ls:
  # Ban .css globally
  .css: exists:0
  "**":
    .css: exists:0

  # Whitelist the single application entrypoint directory
  web:
    .dir: regex:.*
    app.src.css: regex:.*
    .*: exists:0

  # Strictly ban .css in components, layouts, or feature modules
  "web/components/**":
    .dir: regex:.*
    .tsx: regex:.*
    .ts: regex:.*
    .css: exists:0
    .*: exists:0

ignore:
  - .git
  - node_modules
  - dist
  - temp
  # Whitelisted single-entrypoint stylesheets:
  - web/app.src.css
  - src/styles/globals.css
```

---

## 3. Guardrail 2: AST & Semantic Checks via `@shadcn/lint` (Proposed)

> Not installed in this repository. The configuration below is a proposal for consumers; today the audit script in section 5 covers these rules with text patterns.

`@shadcn/lint` provides an agent-first static analysis plugin designed for Tailwind CSS v4 design systems. It hooks directly into ESLint flat config (`eslint.config.mjs`) or Oxlint.

### Proposed Rules & Agent Feedback

```javascript
import { plugin as shadcn } from "@shadcn/lint";

export default [
  {
    plugins: { shadcn },
    rules: {
      // 1. Prevent restyling core design system components
      "shadcn/no-restyle": [
        "error",
        {
          "allow": ["layout"],
          "message": "Do not restyle @rtkelly-labs/design-system components with custom appearance classes. Use component variants or props."
        }
      ],

      // 2. Ban raw palette colors and hex literals
      "shadcn/no-raw-colors": [
        "error",
        {
          "message": "Raw colors (e.g. bg-blue-500, #hex) are banned. Use semantic tokens (e.g. text-accent-primary, bg-surface-raised, border-edge-subtle)."
        }
      ],

      // 3. Ban arbitrary bracket values
      "shadcn/no-arbitrary-values": [
        "error",
        {
          "message": "Arbitrary bracket values (e.g. p-[13px], text-[0.82rem]) are banned. Use design system scale tokens."
        }
      ],

      // 4. Ban inline styles
      "shadcn/no-inline-styles": [
        "error",
        {
          "message": "Inline style={{ ... }} attributes are banned. Use Tailwind role classes or component props."
        }
      ],

      // 5. Catch typos and dead classes
      "shadcn/no-unknown-classes": "error",
      "shadcn/require-static-classes": "error"
    },
    settings: {
      shadcn: {
        ui: "@rtkelly-labs/design-system"
      }
    }
  }
];
```

---

## 4. Mechanisms for Escape Hatches

Guardrails without escape hatches cause agents to hallucinate workarounds, get stuck in infinite repair loops, or disable linters entirely. We define a 3-tier escape hatch model:

```
┌─────────────────────────────────────────────────────────────┐
│ Tier 1: Filesystem Escape Hatch (ls-lint)                   │
│         Designated folder: src/styles/escape-hatches/*.css  │
├─────────────────────────────────────────────────────────────┤
│ Tier 2: Linter Contract Exemption                           │
│         allow: ["layout"] on container boundaries           │
├─────────────────────────────────────────────────────────────┤
│ Tier 3: Code-Level Structured Justification                │
│         // eslint-disable-next-line ... -- ESCAPE_HATCH(...)│
└─────────────────────────────────────────────────────────────┘
```

### Tier 1: Filesystem Escape Hatch
When an application genuinely requires a raw CSS file (e.g. WebGL fragment canvas setup, Remotion video keyframe transitions, or complex 3rd-party integration):
1. The stylesheet must be placed exclusively in a designated directory: `src/styles/escape-hatches/`.
2. That directory is explicitly whitelisted in `.ls-lint.yml` `ignore:`.
3. Ad-hoc `.css` files directly adjacent to components remain strictly forbidden.

### Tier 2: Layout Contract Exemption
The proposed `@shadcn/lint` configuration sets `allow: ["layout"]`.
* **Allowed on components**: `w-full`, `max-w-md`, `flex-1`, `col-span-2`, `mt-4`.
* **Banned on components**: `p-*`, `bg-*`, `text-*`, `rounded-*`, `border-*`.
* **Outcome**: Agents can compose components into layout grids without modifying internal appearance.

### Tier 3: Code-Level Escape Hatch with Mandatory Explanation
When an agent or developer must bypass a rule in JSX/TSX:
1. Every disable comment **MUST** include a structured reason tag:
   ```tsx
   {/* eslint-disable-next-line shadcn/no-arbitrary-values -- ESCAPE_HATCH(canvas): fixed aspect ratio required for 3D viewer */}
   <div className="h-[420px] w-full">
   ```
2. Any `eslint-disable` comment lacking `-- ESCAPE_HATCH(<domain>): <reason>` fails verification when checked with `check-design-system-guardrails`.

---

## 5. Automated Verification: `check-design-system-guardrails`

To verify whether a consumer repository or new tool correctly enforces these guardrails, run the estate verifier:

```bash
# Verify the current repository
pnpm check:guardrails

# Verify any repository or target path
node scripts/check-design-system-guardrails.mjs --target /path/to/repo
```

### What It Asserts:
1. **Package Scope**: Validates `package.json` depends on `@rtkelly-labs/design-system` (and flags `@rtkelly13/*`, `link:` and `file:` directories, but not a packed `file:*.tgz`).
2. **Filesystem Governance**: Validates `.ls-lint.yml` exists and declares `.css: exists:0` both at the root and under `"**"`.
3. **CSS Confinement**: Scans the filesystem to ensure every `.css` file is named by the `.ls-lint.yml` `ignore:` list, the only allowlist.
4. **Negative Guardrails**: Scans TSX/JSX for forbidden classes (`rounded-*`, raw hex colors, arbitrary brackets) unless accompanied by a valid `-- ESCAPE_HATCH(...)` annotation.
5. **Escape Hatch Syntax**: Verifies all suppression comments adhere to the structured format.
