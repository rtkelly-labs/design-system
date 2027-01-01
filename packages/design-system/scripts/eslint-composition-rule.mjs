/**
 * The local rule: parts of the system go together the way `tests/composition/rules.ts` says.
 *
 * It runs each `lint` rule's own `breaks` over the JSX, read as a scene. The rule that is reported is
 * then exactly the rule that was tried in a browser (`pnpm test:compose --rules`), and one that stops
 * holding there is taken out in one place.
 */

import { citeIntent } from '../src/lib/intents.ts';
import { RULES } from '../tests/composition/rules.ts';
import { scenesOf } from './composition-from-jsx.mjs';

const LINTED = Object.entries(RULES).filter(([, rule]) => rule.guard === 'lint');

export const composition = {
  meta: {
    type: 'problem',
    docs: { description: 'Put the parts together the way they were measured to hold. See docs/testing.md.' },
    schema: [{ type: 'object', properties: { local: { type: 'boolean' } }, additionalProperties: false }],
  },
  create(context) {
    // `local` is for the package itself, whose stories import a component by its path. Anywhere else a
    // `Toolbar` that comes from another module is another Toolbar.
    const others = new Set();
    return {
      ImportDeclaration(node) {
        if (context.options[0]?.local || node.source.value === '@rtkelly-labs/design-system') return;
        for (const one of node.specifiers) others.add(one.local.name);
      },
      JSXElement(node) {
        // Read once, from the outermost element: the rest of the tree is in its scene.
        for (let up = node.parent; up; up = up.parent) if (up.type === 'JSXElement') return;
        for (const root of outermost(node, others)) {
          const scenes = scenesOf(root, others);
          for (const [id, rule] of LINTED) {
            // Once for an element, however many of the scenes it breaks the rule in.
            const broken = new Set(scenes.flatMap(({ scene, from }) => rule.breaks(scene).map((at) => from.get(at))));
            for (const element of broken) if (element) context.report({ node: element.openingElement, message: `${rule.says} Why: ${citeIntent(rule.intent)}. (${id})` });
          }
        }
      },
    };
  },
};

/** The element, and any that an attribute or an unknown component hides from its scene. */
function outermost(node, others) {
  const roots = [];
  const covered = new Set();
  const visit = (at) => {
    if (!at || typeof at.type !== 'string') return;
    if (at.type === 'JSXElement' && !covered.has(at)) {
      roots.push(at);
      for (const { from } of scenesOf(at, others)) for (const element of from.values()) covered.add(element);
    }
    for (const [key, value] of Object.entries(at)) {
      if (key === 'parent') continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  };
  visit(node);
  return roots;
}
