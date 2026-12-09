/**
 * An experiment manifest (`experiments/<id>.json`): the question, what is shown,
 * and the variants judged against each other.
 *
 * Read strictly. Nothing is coerced, unknown keys are errors, and each error
 * names the file, the JSON path, what was expected and what was found, so a
 * typo in a manifest fails before a session starts instead of skewing one.
 */

import { readFileSync } from 'node:fs';
import { SAMPLES } from '../src/samples/registry.ts';

export interface VariantSpec {
  /** Shown only at the reveal and in the results. */
  id: string;
  /** A ref of the monorepo, built once and served statically. */
  ref?: string;
  /**
   * With `ref`: the design-system to install, as `local` (the package at that same
   * commit), `npm:<version>` or `git:<ref>`. Default: the source in `package.json`
   * `config.designSystem`. (`path:` is refused here: a checkout changes under a
   * cached build.)
   */
  designSystem?: string;
  /** A server you already run, e.g. `pnpm dev` in some worktree. Live, but its port is fixed, so it is less blind. */
  url?: string;
  note?: string;
}

export interface Experiment {
  id: string;
  question: string;
  samples: string[];
  levels: string[];
  widths: number[];
  criteria: string[];
  /** How many times each pair is shown for each sample × level × width. */
  repeats: number;
  /** Extra trials, as a fraction of the paired ones, that show one variant on both sides. */
  controls: number;
  variants: VariantSpec[];
}

export class ManifestError extends Error {}

type Json = unknown;

const kind = (v: Json) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

class Reader {
  readonly file: string;
  constructor(file: string) {
    this.file = file;
  }

  fail(at: string, expected: string, found: Json): never {
    const shown = typeof found === 'string' ? JSON.stringify(found) : kind(found);
    throw new ManifestError(`${this.file}: ${at}: expected ${expected}, found ${shown}`);
  }

  object(v: Json, at: string, keys: readonly string[]): Record<string, Json> {
    if (kind(v) !== 'object') this.fail(at, 'an object', v);
    const o = v as Record<string, Json>;
    const unknown = Object.keys(o).find((k) => !keys.includes(k));
    if (unknown) this.fail(`${at}.${unknown}`, `one of ${keys.join(', ')}`, unknown);
    return o;
  }

  string(v: Json, at: string, pattern?: RegExp, describe = 'a non-empty string'): string {
    if (typeof v !== 'string' || v.trim() === '' || (pattern && !pattern.test(v))) this.fail(at, describe, v);
    return v as string;
  }

  int(v: Json, at: string, min: number, max: number): number {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
      this.fail(at, `an integer from ${min} to ${max}`, v);
    }
    return v as number;
  }

  array<T>(v: Json, at: string, min: number, max: number, item: (x: Json, at: string) => T): T[] {
    if (!Array.isArray(v) || v.length < min || v.length > max) this.fail(at, `an array of ${min} to ${max} items`, v);
    const items = (v as Json[]).map((x, i) => item(x, `${at}[${i}]`));
    const seen = new Set<string>();
    items.forEach((x, i) => {
      const key = JSON.stringify(x);
      if (seen.has(key)) this.fail(`${at}[${i}]`, 'a value not already listed', x);
      seen.add(key);
    });
    return items;
  }

  oneOf(v: Json, at: string, allowed: readonly string[]): string {
    if (typeof v !== 'string' || !allowed.includes(v)) this.fail(at, `one of ${allowed.join(', ')}`, v);
    return v as string;
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEYS = ['$schema', 'id', 'question', 'samples', 'levels', 'widths', 'criteria', 'repeats', 'controls', 'variants'] as const;
const VARIANT_KEYS = ['id', 'ref', 'designSystem', 'url', 'note'] as const;

/** At most six variants: the judge port block (8133–8138) has six ports to shuffle them across. */
export const MAX_VARIANTS = 6;

export function parseExperiment(json: Json, file: string, levels: readonly string[]): Experiment {
  const r = new Reader(file);
  const o = r.object(json, '$', KEYS);
  const slugs = SAMPLES.map((s) => s.slug);

  const variants = r.array(o.variants, '$.variants', 2, MAX_VARIANTS, (x, at) => {
    const v = r.object(x, at, VARIANT_KEYS);
    const spec: VariantSpec = { id: r.string(v.id, `${at}.id`, SLUG, 'a kebab-case id') };
    if ((v.ref === undefined) === (v.url === undefined)) r.fail(at, 'exactly one of ref or url', x);
    if (v.ref !== undefined) spec.ref = r.string(v.ref, `${at}.ref`);
    if (v.url !== undefined) spec.url = r.string(v.url, `${at}.url`, /^https?:\/\/[^/]+\/?$/, 'an origin such as http://localhost:8131');
    if (v.designSystem !== undefined) {
      if (spec.url) r.fail(`${at}.designSystem`, 'no designSystem on a url variant (it runs whatever it runs)', v.designSystem);
      spec.designSystem = r.string(v.designSystem, `${at}.designSystem`, /^(?:local|(?:npm|git):.+)$/, 'local, npm:<version> or git:<ref>');
    }
    if (v.note !== undefined) spec.note = r.string(v.note, `${at}.note`);
    return spec;
  });
  const ids = variants.map((v) => v.id);
  ids.forEach((id, i) => {
    if (ids.indexOf(id) !== i) r.fail(`$.variants[${i}].id`, 'an id not already used', id);
  });

  return {
    id: r.string(o.id, '$.id', SLUG, 'a kebab-case id'),
    question: r.string(o.question, '$.question'),
    samples: r.array(o.samples, '$.samples', 1, slugs.length, (x, at) => r.oneOf(x, at, slugs)),
    levels: r.array(o.levels, '$.levels', 1, levels.length, (x, at) => r.oneOf(x, at, levels)),
    widths: r.array(o.widths, '$.widths', 1, 4, (x, at) => r.int(x, at, 320, 2560)),
    criteria: o.criteria === undefined ? [] : r.array(o.criteria, '$.criteria', 0, 6, (x, at) => r.string(x, at, SLUG, 'a kebab-case criterion')),
    repeats: o.repeats === undefined ? 1 : r.int(o.repeats, '$.repeats', 1, 10),
    controls: o.controls === undefined ? 0 : controls(r, o.controls),
    variants,
  };
}

function controls(r: Reader, v: Json): number {
  if (typeof v !== 'number' || v < 0 || v > 0.5) r.fail('$.controls', 'a fraction from 0 to 0.5', v);
  return v as number;
}

export function loadExperiment(file: string, levels: readonly string[]): Experiment {
  let json: Json;
  try {
    json = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new ManifestError(`${file}: not readable JSON (${(error as Error).message})`);
  }
  return parseExperiment(json, file, levels);
}
