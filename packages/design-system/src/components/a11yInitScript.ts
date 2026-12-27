/**
 * The pre-paint script for the reader's accessibility settings, and the names
 * and rules it shares with `A11yProvider` (ADR 0018).
 *
 * Server-safe, for the reason `themeInitScript.ts` is: a root layout calls it.
 * The script is generated from the same table the provider uses, and
 * `A11yProvider.test.tsx` runs one against the other.
 */
import type { ReaderColorSet } from '../theme/levels';

/** The four settings, and what each can be set to, in the order they are offered. The first is what it is until a reader chooses. */
export const A11Y_CHOICES = {
  colors: ['standard', 'red-green', 'blue-yellow', 'none'],
  contrast: ['system', 'standard', 'more'],
  motion: ['system', 'full', 'reduced'],
  links: ['standard', 'underlined'],
} as const satisfies { colors: readonly ('standard' | ReaderColorSet)[] } & Record<string, readonly string[]>;

export type A11ySetting = keyof typeof A11Y_CHOICES;

/** What a reader has chosen, one value for each setting. */
export type A11yState = { readonly [S in A11ySetting]: (typeof A11Y_CHOICES)[S][number] };

export const A11Y_SETTINGS = Object.keys(A11Y_CHOICES) as readonly A11ySetting[];

/** Nothing chosen: the standard design, and the system's own requests for contrast and motion. */
export const A11Y_DEFAULT: A11yState = { colors: 'standard', contrast: 'system', motion: 'system', links: 'standard' };

/** Where the choices are kept, as one JSON object. */
export const A11Y_STORAGE_KEY = 'ds-a11y';

/** The media query the system asks for contrast with. Motion's is answered in the stylesheet. */
export const CONTRAST_MORE_QUERY = '(prefers-contrast: more)';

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
  return Object.fromEntries(
    A11Y_SETTINGS.map((setting) => {
      const choices: readonly unknown[] = A11Y_CHOICES[setting];
      return [setting, choices.includes(stored[setting]) ? stored[setting] : A11Y_DEFAULT[setting]];
    }),
  ) as unknown as A11yState;
}

/** The JSON to keep: only what differs from the default, and `null` when nothing does. */
export function serialiseA11yState(state: A11yState): string | null {
  const chosen = A11Y_SETTINGS.filter((setting) => state[setting] !== A11Y_DEFAULT[setting]);
  return chosen.length === 0 ? null : JSON.stringify(Object.fromEntries(chosen.map((setting) => [setting, state[setting]])));
}

/**
 * What goes on the document: the choice itself, and nothing at all for
 * `standard` or `system`, so the default page carries no attribute. The one
 * exception is a system that asks for more contrast, which gets it.
 */
export function resolveA11yAttribute(setting: A11ySetting, choice: string, systemContrastMore: boolean): string | null {
  if (choice === 'system') return setting === 'contrast' && systemContrastMore ? 'more' : null;
  return choice === 'standard' ? null : choice;
}

/**
 * The script to run before first paint, so a page is never drawn one way and
 * then another. Put it in the document head beside {@link getThemeInitScript}'s:
 *
 * ```tsx
 * <script dangerouslySetInnerHTML={{ __html: getThemeInitScript() + getA11yInitScript() }} />
 * ```
 */
export function getA11yInitScript(): string {
  return `(function(){try{var c=${JSON.stringify(A11Y_CHOICES)},s={};try{s=JSON.parse(localStorage.getItem(${JSON.stringify(A11Y_STORAGE_KEY)})||"{}")||{}}catch(e){}for(var k in c){var v=c[k].indexOf(s[k])===-1?c[k][0]:s[k];if(v==="system")v=k==="contrast"&&window.matchMedia&&window.matchMedia(${JSON.stringify(CONTRAST_MORE_QUERY)}).matches?"more":null;if(v&&v!=="standard")document.documentElement.setAttribute("data-a11y-"+k,v)}}catch(e){}})();`;
}
