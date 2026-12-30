import { describe as group, expect, it } from 'vitest';
import { addClause, apply, dateRange, describe as say, format, isFiller, nearly, read, run } from './query';
import type { Part, Query } from './query';
import { FIELDS, NOW, RUNS } from './rows';
import { complete, settle } from './suggest';

const ask = (text: string): Query => apply({ clauses: [] }, read(text, FIELDS));
const typed = (text: string) => format(ask(text), FIELDS);
const kinds = (text: string) => read(text, FIELDS).map((p: Part) => p.kind);

group('read', () => {
  it.each([
    ['slowest failed regression runs on oxbow last week', 'status:failed workflow:regression repo:oxbow started:last-week sort:-duration'],
    ['failed or cancelled runs by mara', 'status:failed,cancelled author:mara'],
    ['failed cancelled', 'status:failed,cancelled'],
    ['slower than 10 minutes', 'duration:>10'],
    ['took over 90s', 'duration:>1.5'],
    ['over $1.50 since yesterday', 'cost:>1.5 started:>=yesterday'],
    ['cost at least 2', 'cost:>=2'],
    ['passed runs not on docs', 'status:passed'],
    ['branch pager not failed', 'branch:pager -status:failed'],
    ['needs you newest first', 'status:needs-you sort:-started'],
    ['most expensive releases', 'workflow:release sort:-cost'],
    ['before 2026-12-01', 'started:<2026-12-01'],
    ['flaky focus', '"flaky focus"'],
    ['"failed"', '"failed"'],
    ['duration>5m', 'duration:>5'],
    ['-repo:rig,blog', '-repo:rig,blog'],
    ['sorted by cost', 'sort:-cost'],
    ['-started:last-week', '-started:last-week'],
    ['not last week', '-started:last-week'],
    ['not since yesterday', 'started:<yesterday'],
    ['-started:>=yesterday', 'started:<yesterday'],
    ['not over 5m', 'duration:<=5'],
    ['-duration:>5m', 'duration:<=5'],
    ['not status:failed', '-status:failed'],
    ['not -status:failed', 'status:failed'],
    ['branch failed', 'branch:failed'],
    ['branch not failed', '-branch:failed'],
    ['duration:>123s', 'duration:>123s'],
    ['started:>=2026-12-21t10:38', 'started:>=2026-12-21T10:38'],
    ['since 2026-12-21T10:38', 'started:>=2026-12-21T10:38'],
  ])('%s', (text, expected) => expect(typed(text)).toBe(expected));

  it('corrects one wrong letter, and says so', () => {
    expect(read('faield', FIELDS)[0]).toMatchObject({ kind: 'clause', corrected: 'failed' });
    expect(nearly('rig', 'rag')).toBe(true);
    expect(kinds('rag')).toEqual(['text']);
  });
  it('asks when a number or a word could be two things', () => {
    expect(read('over 5', FIELDS)[0]).toMatchObject({ kind: 'unclear', options: [{ field: 'duration', values: ['300'] }, { field: 'cost', values: ['5'] }] });
    expect(read('docs', FIELDS)[0]).toMatchObject({ kind: 'unclear', options: [{ field: 'repo' }, { field: 'workflow' }] });
    expect(typed('repo docs')).toBe('repo:docs');
  });
  it('refuses what it cannot do, in words', () => {
    expect(read('failed or oxbow', FIELDS)[1]).toMatchObject({ kind: 'refused' });
    expect(read('status:purple', FIELDS)[0]).toMatchObject({ kind: 'refused', why: 'Status has no value purple.' });
    expect(read('status:', FIELDS)[0]).toMatchObject({ kind: 'refused' });
  });
  it('stays quiet about words that change nothing, and not about others', () => {
    expect(isFiller('show me the')).toBe(true);
    expect(isFiller('the cost')).toBe(false);
  });
  it('accounts for every word', () => {
    for (const text of ['show me the slowest failed runs please', 'not', 'cost', 'over', 'is not', 'started by', 'failed or', 'or', 'branch the', 'last', '  ', '"', '-', ':', 'a:b']) {
      const words = read(text, FIELDS).flatMap((p) => p.text.split(' ')).join(' ');
      expect(words).toBe(text.trim().replace(/^"$/, '"'));
    }
  });
});

group('complete', () => {
  it('turns round what it offers after a minus', () => {
    const offered = (text: string) => complete(text, { clauses: [] }, FIELDS, RUNS, NOW);
    expect(offered('-started:last-w')[0]).toMatchObject({ text: '-started:last-week', label: 'Started not in last week' });
    expect(offered('-duration:')[0]!.text).toMatch(/^duration:<=/);
    expect(offered('not fa')[0]).toMatchObject({ text: 'not status:failed', label: 'Status is not failed' });
  });
  it('counts what taking it would find', () => {
    const found = (query: Query, text: string) => run(RUNS, apply(query, read(text, FIELDS)), FIELDS, NOW).length;
    for (const query of [{ clauses: [] }, ask('oxbow')]) {
      for (const text of ['fa', 'not fa', 'status:failed,canc', '-status:failed,canc', '-duration:', 'failed ox', 'started:']) {
        const all = complete(text, query, FIELDS, RUNS, NOW).filter((s) => s.kind === 'value');
        expect(all.length).toBeGreaterThan(0);
        for (const s of all) expect([s.text, s.count]).toEqual([s.text, found(query, s.text)]);
      }
      for (const text of ['docs', 'failed docs', 'repo:docs docs', 'smoke   not docs, failed', 'over 5']) {
        const all = settle(text, read(text, FIELDS), query, FIELDS, RUNS, NOW);
        expect(all).toHaveLength(2);
        for (const s of all) {
          expect(kinds(s.text)).not.toContain('unclear');
          expect(kinds(s.text)).not.toContain('refused');
          expect([s.text, s.count]).toEqual([s.text, found(query, s.text)]);
        }
      }
    }
  });
  it('settles the word that is unclear, and not one like it', () => {
    expect(settle('repo:docs docs', read('repo:docs docs', FIELDS), { clauses: [] }, FIELDS, RUNS, NOW).map((s) => s.text)).toEqual(['repo:docs repo:docs', 'repo:docs workflow:docs']);
  });
});

group('format', () => {
  it('comes back as the same query', () => {
    for (const text of ['slowest failed regression runs on oxbow last week', 'over $1.50 not cancelled flaky', 'took over 90s', 'not "main branch"', 'branch pager before 2026-11', 'duration:>123s', 'cost:<0.07', 'duration:<1h', 'since 2026-12-21T10:38']) {
      const query = ask(text);
      expect(ask(format(query, FIELDS))).toEqual(query);
    }
  });
});

group('apply and run', () => {
  it('takes either of two values for one field', () => {
    const both = addClause([{ field: 'status', op: 'is', values: ['failed'] }], { field: 'status', op: 'is', values: ['cancelled'] });
    expect(both).toEqual([{ field: 'status', op: 'is', values: ['failed', 'cancelled'] }]);
    const count = (text: string) => run(RUNS, ask(text), FIELDS, NOW).length;
    expect(count('failed cancelled')).toBe(count('failed') + count('cancelled'));
  });
  it('gives the other rows when a clause is turned round', () => {
    const count = (text: string) => run(RUNS, ask(text), FIELDS, NOW).length;
    for (const text of ['last week', 'since last week', 'before last week', 'over 5m', 'status:failed']) {
      expect(count(text)).toBeGreaterThan(0);
      expect(count(`not ${text}`)).toBe(RUNS.length - count(text));
    }
  });
  it('replaces a limit rather than adding a second', () => expect(typed('duration>5m duration>9m')).toBe('duration:>9'));
  it('sorts and filters', () => {
    const rows = run(RUNS, ask('slowest failed over 10m'), FIELDS, NOW);
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every((r, i) => r.status === 'failed' && r.duration > 600 && (i === 0 || rows[i - 1]!.duration >= r.duration))).toBe(true);
  });
  it('knows which days last week was', () => {
    expect(dateRange('last-week', NOW).map((t) => new Date(t).toISOString().slice(0, 10))).toEqual(['2026-12-14', '2026-12-21']);
  });
  it('says a clause in words', () => {
    expect(say({ field: 'status', op: 'not', values: ['failed', 'needs-you'] }, FIELDS)).toEqual({ field: 'Status', op: 'is not', value: 'failed nor needs you' });
    expect(say({ field: 'duration', op: 'gt', values: ['300'] }, FIELDS).value).toBe('5m');
    expect(say({ field: 'started', op: 'gte', values: ['2026-12-21T10:38'] }, FIELDS)).toMatchObject({ op: 'since', value: '21 Dec, 10:38' });
  });
});
