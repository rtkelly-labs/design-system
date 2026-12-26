/**
 * The compendium's full-screen plate viewer, written into the HTML editions.
 *
 * Every plate image sits inside a link to its full-resolution capture, so a
 * click works with scripts off (and in the PDF, where the link survives).
 * With scripts on, the click opens this overlay instead:
 *
 *   ← / →     previous / next plate in document order
 *   1 2 3 …   the same view (sample, path, level, width, weight) in variant n
 *   Esc       close
 *
 * The markup is static so `inlineStyles` compiles its classes like any other;
 * the script only sets attributes (`data-open`, `data-zoom`, `aria-pressed`).
 * Plates are matched across variants by the data-* attributes renderPlate
 * writes on every <article>.
 */
const BUTTON =
  'cursor-pointer border border-neutral-500 bg-neutral-800 px-2.5 py-1 font-mono text-xs text-neutral-100 aria-pressed:bg-neutral-100 aria-pressed:text-neutral-900';

export const VIEWER_MARKUP = `<div data-cv-overlay role="dialog" aria-modal="true" aria-label="Plate viewer"
  class="fixed inset-0 z-50 hidden flex-col bg-neutral-950/95 font-mono text-xs text-neutral-100 data-[open]:flex print:hidden">
  <div class="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-neutral-700 px-3.5 py-2.5">
    <span data-cv-title class="min-w-48 flex-1"></span>
    <span data-cv-variants class="flex flex-wrap gap-1.5"></span>
    <button type="button" data-act="prev" aria-label="Previous plate" class="${BUTTON}">←</button>
    <button type="button" data-act="next" aria-label="Next plate" class="${BUTTON}">→</button>
    <button type="button" data-act="zoom" aria-pressed="false" class="${BUTTON}">1:1</button>
    <a data-cv-open target="_blank" rel="noopener" class="text-sky-300 underline">open image</a>
    <button type="button" data-act="close" aria-label="Close" class="${BUTTON}">Esc</button>
  </div>
  <div data-cv-stage class="group flex flex-1 items-start justify-center overflow-auto p-3">
    <img alt="" class="h-auto max-w-full bg-white group-data-[zoom]:max-w-none" />
  </div>
</div>`;

export const VIEWER_SCRIPT = `(() => {
  const KEYS = ['sample', 'path', 'level', 'width', 'weight'];
  const ov = document.querySelector('[data-cv-overlay]');
  const links = [...document.querySelectorAll('a[data-cv-full]')];
  if (!ov || !links.length) return;
  const art = (a) => a.closest('article').dataset;
  const variants = [...new Set(links.map((a) => art(a).variant))];
  const img = ov.querySelector('img'), title = ov.querySelector('[data-cv-title]');
  const vbox = ov.querySelector('[data-cv-variants]'), stage = ov.querySelector('[data-cv-stage]');
  const open = ov.querySelector('[data-cv-open]'), zoom = ov.querySelector('[data-act=zoom]');
  const template = ov.querySelector('[data-act=prev]');
  const vbuttons = variants.map((v, j) => {
    const b = template.cloneNode(false);
    b.removeAttribute('aria-label');
    b.dataset.act = 'variant'; b.dataset.v = String(j);
    b.textContent = (j + 1) + ' ' + v.replace(/^v\\d+-/, '');
    vbox.append(b);
    return b;
  });
  let i = -1, opener = null;
  const key = (a) => KEYS.map((k) => art(a)[k]).join('|');
  function show(n) {
    i = (n + links.length) % links.length;
    const a = links[i], d = art(a);
    img.src = a.href; img.alt = a.querySelector('img')?.alt ?? '';
    open.href = a.href;
    title.textContent = [d.sample, d.path, d.level, d.width, d.weight].join(' · ');
    vbuttons.forEach((b, j) => b.setAttribute('aria-pressed', String(variants[j] === d.variant)));
  }
  function variant(j) {
    const k = key(links[i]);
    const n = links.findIndex((a) => art(a).variant === variants[j] && key(a) === k);
    if (n >= 0) show(n);
  }
  // aria-modal alone leaves the page reachable by Tab: make everything outside the overlay inert while it is open.
  let benched = [];
  function bench() {
    for (let n = ov; n.parentElement && n !== document.body; n = n.parentElement) {
      for (const sib of n.parentElement.children) if (sib !== n && !sib.inert) { sib.inert = true; benched.push(sib); }
    }
  }
  function close() {
    ov.removeAttribute('data-open'); img.removeAttribute('src');
    benched.forEach((el) => { el.inert = false; }); benched = [];
    opener?.focus();
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cv-full]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault(); opener = a; ov.setAttribute('data-open', ''); bench(); show(links.indexOf(a));
      ov.querySelector('[data-act=close]').focus();
      return;
    }
    const b = e.target.closest('[data-cv-overlay] button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'variant') variant(+b.dataset.v);
    else if (act === 'prev') show(i - 1);
    else if (act === 'next') show(i + 1);
    else if (act === 'zoom') zoom.setAttribute('aria-pressed', String(stage.toggleAttribute('data-zoom')));
    else if (act === 'close') close();
  });
  document.addEventListener('keydown', (e) => {
    if (!ov.hasAttribute('data-open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (/^[1-9]$/.test(e.key) && +e.key <= variants.length) variant(+e.key - 1);
    else return;
    e.preventDefault();
  });
})();`;
