import { actions, extract } from '@antithesishq/bombadil/browser';

/**
 * Up to thirty things on the screen to point at, spread over the page. By role and element and not by
 * `data-slot`, which a component may rename, and then nothing would say that it is no longer pointed at.
 */
const targets = extract(({ document, window }) => {
  const shown = [...document.querySelectorAll('a[href], button, input, select, li, tr, summary, label, svg [aria-label], [role]:not([role="presentation"], [role="none"]), [tabindex]')]
    .filter((at) => !at.closest('.sb-wrapper') && at.checkVisibility())
    .map((at) => {
      const { x, y, width, height } = at.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2, tag: at.tagName.toLowerCase(), role: at.getAttribute('role'), name: (at.getAttribute('aria-label') ?? at.textContent ?? '').trim().slice(0, 60) };
    })
    .filter(({ x, y }) => x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight);
  const every = Math.ceil(shown.length / 30);
  return shown.filter((_, index) => index % every === 0);
});

export const pointAt = actions(() => targets.current.map(({ x, y, tag, role, name }) => ({
  Hover: {
    fingerprint: { testId: null, id: null, role, accessibleName: name, tag, href: null, nameAttr: null, placeholder: null, inputType: null, textContent: null, structuralPath: null },
    point: { x: [x, x] as [number, number], y: [y, y] as [number, number] },
  },
})));
