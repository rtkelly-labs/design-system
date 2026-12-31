/**
 * The pre-paint script for the reader's accessibility settings, and the names
 * and rules it shares with `A11yProvider` (ADR 0018).
 *
 * Server-safe, for the reason `themeInitScript.ts` is: a root layout calls it.
 * The script is generated from the same table the provider uses, and
 * `A11yProvider.test.tsx` runs one against the other.
 */
import type { ReaderColorSet } from '../theme/levels';
import type { ReaderDensity, ReaderText } from '../theme/media';

/** The settings, and what each can be set to, in the order they are offered. The first is what it is until a reader chooses. */
export const A11Y_CHOICES = {
  colors: ['standard', 'red-green', 'blue-yellow', 'none'],
  contrast: ['system', 'standard', 'high'],
  motion: ['system', 'full', 'reduced'],
  text: ['standard', 'large', 'larger'],
  density: ['system', 'compact', 'standard', 'roomy'],
  targets: ['standard', 'large'],
} as const satisfies { colors: readonly ('standard' | ReaderColorSet)[]; text: readonly ReaderText[]; density: readonly ('system' | ReaderDensity)[] } & Record<string, readonly string[]>;

export type A11ySetting = keyof typeof A11Y_CHOICES;

type Choices = { readonly [S in A11ySetting]: (typeof A11Y_CHOICES)[S][number] };

/** What a reader has chosen, one value for each setting. */
export type A11yState = Choices & {
  /** Density again, for the pages that have one of their own, by {@link pageKey}. Such a page goes by this and not by `density`. */
  readonly pageDensity?: Readonly<Record<string, Choices['density']>>;
};

/** The name a page's own choice is kept under: its path, the same with and without a slash at the end. */
export const pageKey = (path: string): string => path.replace(/\/+$/, '') || '/';

export const A11Y_SETTINGS = Object.keys(A11Y_CHOICES) as readonly A11ySetting[];

/** Nothing chosen: the standard design, with the system's own requests for contrast and motion, and room for a finger where there is no mouse. */
export const A11Y_DEFAULT: A11yState = { colors: 'standard', contrast: 'system', motion: 'system', text: 'standard', density: 'system', targets: 'standard' };

/** Where the choices are kept, as one JSON object. */
export const A11Y_STORAGE_KEY = 'ds-a11y';

/** The media query the system asks for contrast with. Motion's is answered in the stylesheet. */
export const CONTRAST_MORE_QUERY = '(prefers-contrast: more)';

/** Whether what a page is mostly pointed at with is a finger. */
export const TOUCH_QUERY = '(pointer: coarse)';

/** What `system` stands for, for the two settings a script answers: the query that asks, and what it asks for. Motion's is the stylesheet's. */
export const A11Y_SYSTEM = {
  contrast: { query: CONTRAST_MORE_QUERY, choice: 'high' },
  density: { query: TOUCH_QUERY, choice: 'roomy' },
} as const satisfies { [S in A11ySetting]?: { query: string; choice: A11yState[S] } };

/** The attribute a setting puts on the document. */
export const a11yAttribute = (setting: A11ySetting): string => `data-a11y-${setting}`;

/** Read stored choices, whatever is in there. A value this version does not know is the default, so a bad one costs a setting and never a page. */
export function parseA11yState(raw: string | null | undefined): A11yState {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw || '{}');
    if (typeof parsed === 'object' && parsed !== null) stored = parsed as Record<string, unknown>;
  } catch {
    // Not ours, or cut short.
  }
  const known = (setting: A11ySetting, value: unknown) => (A11Y_CHOICES[setting] as readonly unknown[]).includes(value);
  const pages = Object.entries(stored.pageDensity ?? {}).filter(([, value]) => known('density', value));
  return {
    ...Object.fromEntries(A11Y_SETTINGS.map((setting) => [setting, known(setting, stored[setting]) ? stored[setting] : A11Y_DEFAULT[setting]])),
    ...(pages.length > 0 && { pageDensity: Object.fromEntries(pages) }),
  } as unknown as A11yState;
}

/** The JSON to keep: only what differs from the default, and `null` when nothing does. */
export function serialiseA11yState(state: A11yState): string | null {
  const chosen: [string, unknown][] = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]).map((setting) => [setting, state[setting]]);
  if (Object.keys(state.pageDensity ?? {}).length > 0) chosen.push(['pageDensity', state.pageDensity]);
  return chosen.length === 0 ? null : JSON.stringify(Object.fromEntries(chosen));
}

/**
 * What goes on the document: the choice itself, and nothing at all for
 * `standard` or `system`, so the default page carries no attribute. The
 * exceptions are a system that asks for more contrast, which gets `high`, and
 * a touch screen, which gets `roomy`. `matches` answers a media query, and
 * `siteDensity` is what the site has said its density is.
 */
export function resolveA11yAttribute(setting: A11ySetting, choice: string, matches: (query: string) => boolean, siteDensity?: ReaderDensity): string | null {
  if (choice === 'system') {
    if (setting === 'density' && siteDensity) return siteDensity === 'standard' ? null : siteDensity;
    const system = setting === 'contrast' || setting === 'density' ? A11Y_SYSTEM[setting] : undefined;
    return system && matches(system.query) ? system.choice : null;
  }
  return choice === 'standard' ? null : choice;
}

/** What the site decides for a reader who has not. Give the same to `getA11yInitScript` and `A11yProvider`. */
export interface A11ySiteOptions {
  /** The density of the site. Without one it is roomy on a touch screen and standard anywhere else. */
  density?: ReaderDensity;
}

/**
 * The script to run before first paint, so a page is never drawn one way and
 * then another. Put it in the document head beside {@link getThemeInitScript}'s:
 *
 * ```tsx
 * <script dangerouslySetInnerHTML={{ __html: getThemeInitScript() + getA11yInitScript() }} />
 * ```
 */
export function getA11yInitScript({ density }: A11ySiteOptions = {}): string {
  return `(function(){try{var c=${JSON.stringify(A11Y_CHOICES)},y=${JSON.stringify(A11Y_SYSTEM)},s={};try{s=JSON.parse(localStorage.getItem(${JSON.stringify(A11Y_STORAGE_KEY)})||"{}")||{}}catch(e){}var p=(s.pageDensity||{})[location.pathname.replace(/\\/+$/,"")||"/"];if(c.density.indexOf(p)!==-1)s.density=p;for(var k in c){var v=c[k].indexOf(s[k])===-1?c[k][0]:s[k];${density ? `if(k==="density"&&v==="system")v=${JSON.stringify(density)};` : ''}if(v==="system")v=y[k]&&window.matchMedia&&window.matchMedia(y[k].query).matches?y[k].choice:null;if(v&&v!=="standard")document.documentElement.setAttribute("data-a11y-"+k,v)}}catch(e){}})();`;
}
