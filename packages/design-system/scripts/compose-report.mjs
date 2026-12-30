/** The page a composition run leaves behind: each finding with its smallest scene, drawn, and what the rules came to. */

import { CHECKS } from '../tests/composition/checks.ts';

const text = (value) => String(value).replace(/[&<>"]/g, (at) => `&#${at.charCodeAt(0)};`);
const share = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : 'none');

const STYLE = `
:root { color-scheme: light dark; font: 15px/1.5 system-ui, sans-serif; }
body { max-width: 72rem; margin: 0 auto; padding: 2rem 1.25rem; }
h1 { font-size: 1.6rem; } h2 { font-size: 1.2rem; margin-top: 2.5rem; } h3 { font-size: 1rem; margin: 0; }
section.finding { border-top: 1px solid #8886; padding: 1.25rem 0; }
.pictures { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: .75rem; }
figure { margin: 0; max-width: 100%; } figcaption { font-size: .85rem; opacity: .75; }
img { max-width: 100%; max-height: 26rem; border: 1px solid #8886; display: block; }
code { font: .85em ui-monospace, monospace; overflow-wrap: anywhere; }
.wide { overflow-x: auto; } table { border-collapse: collapse; } th, td { text-align: left; vertical-align: top; padding: .35rem .75rem .35rem 0; border-bottom: 1px solid #8884; }
td.n { text-align: right; font-variant-numeric: tabular-nums; } p { max-width: 46rem; }`;

function finding(entry) {
  const [first] = entry.causes;
  const captions = first.change ? ['Before', `After: ${first.change.prop} is ${first.change.to}`] : [`In a ${first.width}px window`];
  return `<section class="finding">
<h3>${text(entry.key)}</h3>
<p>In ${entry.walks} walks and ${entry.scenes} scenes. ${text(first.detail ?? '')}</p>
<ul>${entry.causes.slice(0, 4).map((one) => `<li><code>${text(one.line)}</code> (${one.width}px, seed ${one.seeds.join(', ')})</li>`).join('')}</ul>
<div class="pictures">${entry.pictures.map((data, at) => `<figure><img alt="" src="data:image/png;base64,${data}"><figcaption>${text(captions[at])}</figcaption></figure>`).join('')}</div>
</section>`;
}

const rulesTable = ({ rules, from }) => `<h2>The rules</h2>
<p>Each was tried where a scene breaks it, on seeds from ${from}: the defect it is about, before and after that place alone was repaired.</p>
<div class="wide"><table><thead><tr><th>Rule</th><th>Verdict</th><th>Places</th><th>Had the defect</th><th>Repaired</th><th>Something new</th></tr></thead><tbody>
${rules.map((rule) => `<tr><td><b>${rule.id}</b><br>${text(rule.says)}</td><td>${rule.verdict}</td><td class="n">${rule.sites}</td><td class="n">${share(rule.had, rule.sites)}</td><td class="n">${share(rule.gone, rule.had)}</td><td class="n">${share(rule.worse, rule.walks)}</td></tr>`).join('\n')}
</tbody></table></div>`;

export function compositionReport({ scenes, walks, steps, from, findings }, tried) {
  const checks = Object.entries(CHECKS).filter(([check]) => findings.some((entry) => entry.check === check));
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Composition walk</title><style>${STYLE}</style>
<h1>Composition walk</h1>
<p>${scenes} scenes from ${walks} walks of ${steps} edits, seeds from ${from}: ${findings.length} findings. Each is shown as the smallest scene that still has it.</p>
${tried ? rulesTable(tried) : ''}
<h2>What was found</h2>
${checks.map(([check, says]) => `<h2>${check}: ${text(says)}</h2>${findings.filter((entry) => entry.check === check).map(finding).join('\n')}`).join('\n')}
</html>
`;
}
