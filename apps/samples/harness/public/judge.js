// The judging page. It knows two URLs per trial and nothing else: which
// variant is behind each pane comes from the server only after the verdict.

const $ = (id) => document.getElementById(id);
const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }).then((r) =>
    r.json().then((json) => (r.ok ? json : Promise.reject(new Error(json.error ?? r.statusText)))),
  );

let trial;
let shownAt = 0;
let loaded = 0;
let revealed = false;

/**
 * Each pane renders the sample at the trial's width, as a browser window that
 * wide would, then scales it down to fit: the layout is the one a reader at
 * that width gets, not a squeezed one.
 */
function fit(frame) {
  const iframe = frame.querySelector('iframe');
  if (!iframe || !trial) return;
  const scale = Math.min(1, frame.clientWidth / trial.width);
  iframe.style.width = `${trial.width}px`;
  iframe.style.height = `${frame.clientHeight / scale}px`;
  iframe.style.transform = `scale(${scale})`;
}

function mount(frame, src) {
  frame.classList.remove('ready');
  frame.replaceChildren();
  const iframe = document.createElement('iframe');
  // Hidden until both panes have loaded: `ready()` marks each frame, its `group`.
  iframe.className = 'invisible block origin-top-left border-0 bg-surface-base group-[.ready]:visible';
  iframe.title = frame.id === 'left-frame' ? 'Left variant' : 'Right variant';
  // Both panes appear together, so load order is not a tell.
  iframe.addEventListener('load', () => {
    loaded += 1;
    if (loaded === 2) ready();
  });
  iframe.src = src;
  frame.append(iframe);
  fit(frame);
}

function ready() {
  $('left-frame').classList.add('ready');
  $('right-frame').classList.add('ready');
  $('pick-left').disabled = false;
  $('pick-right').disabled = false;
  shownAt = performance.now();
}

function criteria() {
  const marks = {};
  for (const name of session.criteria) {
    const picked = document.querySelector(`input[name="c-${name}"]:checked`);
    if (picked) marks[name] = picked.value;
  }
  return marks;
}

function resetForm() {
  $('vote').reset();
  $('pick-left').disabled = true;
  $('pick-right').disabled = true;
}

async function nextTrial() {
  revealed = false;
  $('reveal').hidden = true;
  resetForm();
  const t = await post('/api/next');
  if (t.done) {
    trial = undefined;
    $('progress').textContent = `${t.total} of ${t.total}`;
    $('left-frame').replaceChildren();
    $('right-frame').replaceChildren();
    $('question').textContent = 'Session complete. Run pnpm report for the results.';
    $('vote').hidden = true;
    return;
  }
  trial = t;
  loaded = 0;
  $('progress').textContent = `${t.index} of ${t.total}`;
  mount($('left-frame'), t.left);
  mount($('right-frame'), t.right);
}

async function vote(choice) {
  if (!trial || $('pick-left').disabled) return;
  $('pick-left').disabled = true;
  $('pick-right').disabled = true;
  try {
    const r = await post('/api/verdict', {
      trial: trial.trial,
      choice,
      criteria: criteria(),
      reason: $('reason').value,
      ms: performance.now() - shownAt,
    });
    const name = (s) => `${s.variant}${s.note ? ` (${s.note})` : ''}`;
    $('reveal-body').textContent = r.control
      ? `A control: both panes were ${name(r.left)}. You chose ${choice}.`
      : `Left was ${name(r.left)}. Right was ${name(r.right)}. You chose ${choice === 'left' ? name(r.left) : name(r.right)}.`;
    revealed = true;
    $('reveal').hidden = false;
    $('next').focus();
  } catch (error) {
    alert(error.message);
    await nextTrial();
  }
}

function renderCriteria() {
  const box = $('criteria');
  if (session.criteria.length === 0) return;
  box.hidden = false;
  for (const name of session.criteria) {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2';
    const label = document.createElement('span');
    label.className = 'min-w-28';
    label.textContent = name;
    row.append(label);
    for (const [value, text] of [['left', 'Left'], ['same', 'Same'], ['right', 'Right']]) {
      const option = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.className = 'mt-[3px] mr-[3px] ml-[5px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-primary';
      input.name = `c-${name}`;
      input.value = value;
      option.append(input, ` ${text}`);
      row.append(option);
    }
    box.append(row);
  }
}

$('vote').addEventListener('submit', (event) => {
  event.preventDefault();
  vote(event.submitter?.value);
});
$('skip').addEventListener('click', async () => {
  await post('/api/skip');
  await nextTrial();
});
$('next').addEventListener('click', () => nextTrial());
document.addEventListener('keydown', (event) => {
  if (revealed && event.key === 'Enter') {
    event.preventDefault();
    nextTrial();
    return;
  }
  if (revealed || document.activeElement?.tagName === 'TEXTAREA') return;
  if (event.key === 'ArrowLeft') vote('left');
  if (event.key === 'ArrowRight') vote('right');
});
window.addEventListener('resize', () => {
  fit($('left-frame'));
  fit($('right-frame'));
});

const session = await fetch('/api/session').then((r) => r.json());
$('question').textContent = session.question;
renderCriteria();
await nextTrial();
