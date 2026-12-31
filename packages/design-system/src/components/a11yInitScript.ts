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

/** The settings a page can have a choice of its own for: what depends on the work on it, and not only on who is reading. */
export const PAGE_SETTINGS = ['text', 'density'] as const satisfies readonly A11ySetting[];

/** What a reader has chosen for one page, which goes before what they chose for the site. */
export type A11yPageState = Pick<Choices, (typeof PAGE_SETTINGS)[number]>;

/** What a reader has chosen, one value for each setting. */
export type A11yState = Choices & {
  /** The pages with choices of their own, by {@link pageKey}. */
  readonly pages?: Readonly<Record<string, A11yPageState>>;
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
  const read = (settings: readonly A11ySetting[], from: Record<string, unknown>) =>
    Object.fromEntries(settings.map((setting) => [setting, known(setting, from[setting]) ? from[setting] : A11Y_DEFAULT[setting]]));
  const pages = Object.entries(stored.pages ?? {}).filter(([, own]) => own).map(([path, own]) => [path, read(PAGE_SETTINGS, own as Record<string, unknown>)]);
  return { ...read(A11Y_SETTINGS, stored), ...(pages.length > 0 && { pages: Object.fromEntries(pages) }) } as unknown as A11yState;
}

/** The JSON to keep: only what differs from the default, and `null` when nothing does. */
export function serialiseA11yState(state: A11yState): string | null {
  const chosen: [string, unknown][] = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]).map((setting) => [setting, state[setting]]);
  if (Object.keys(state.pages ?? {}).length > 0) chosen.push(['pages', state.pages]);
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
  /** The density of the pages that start at another, by path, such as `{ '/board': 'compact' }`. `/boards/*` is every page under `/boards`. Not on a touch screen, which keeps the room for a finger. */
  pageDensity?: Readonly<Record<string, ReaderDensity>>;
}

/** The density the site has given the page at `path`: its own, or that of the nearest `*` over it, or the site's, which is the only one on a touch screen. */
export function siteDensityOf({ density, pageDensity = {} }: A11ySiteOptions, path: string, touch: boolean): ReaderDensity | undefined {
  if (touch) return density;
  const page = pageKey(path);
  const over = page.split('/').map((_, at, parts) => `${parts.slice(0, at).join('/')}/*`).slice(1);
  return [page, ...over.reverse()].map((key) => pageDensity[key]).find(Boolean) ?? density;
}

/**
 * The script to run before first paint, so a page is never drawn one way and
 * then another. Put it in the document head beside {@link getThemeInitScript}'s:
 *
 * ```tsx
 * <script dangerouslySetInnerHTML={{ __html: getThemeInitScript() + getA11yInitScript() }} />
 * ```
 */
export function getA11yInitScript({ density, pageDensity }: A11ySiteOptions = {}): string {
  const json = JSON.stringify;
  // `siteDensityOf` again, in a browser's own words.
  const site = !density && !pageDensity ? '' : `var m=window.matchMedia&&window.matchMedia(${json(TOUCH_QUERY)}).matches?{}:${json(pageDensity ?? {})},q=p,d=m[p];while(!d&&q){q=q.slice(0,q.lastIndexOf("/"));d=m[q+"/*"]}d=d||${json(density ?? '')};if(d&&s.density===c.density[0])s.density=d;`;
  return `(function(){try{var c=${json(A11Y_CHOICES)},y=${json(A11Y_SYSTEM)},s={},k;try{s=JSON.parse(localStorage.getItem(${json(A11Y_STORAGE_KEY)})||"{}")||{}}catch(e){}var p=location.pathname.replace(/\\/+$/,"")||"/",g=(s.pages||{})[p];if(g)${json(PAGE_SETTINGS)}.forEach(function(k){s[k]=g[k]});for(k in c)if(c[k].indexOf(s[k])===-1)s[k]=c[k][0];${site}for(k in c){var v=s[k];if(v==="system")v=y[k]&&window.matchMedia&&window.matchMedia(y[k].query).matches?y[k].choice:null;if(v&&v!=="standard")document.documentElement.setAttribute("data-a11y-"+k,v)}}catch(e){}})();`;
}
