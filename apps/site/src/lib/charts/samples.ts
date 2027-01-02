/** Example files. All of it is made up, by a generator that always gives the same rows. Each is read as a person's own file is. */
function dice(seed: number) {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296; };
}
const csv = (head: string, rows: readonly (readonly (string | number)[])[]) => [head, ...rows.map((row) => row.join(','))].join('\n');
const pad = (n: number) => String(n).padStart(2, '0');
/** A moment so many minutes into the 12th of October 2026, as a log writes it. */
const clock = (minutes: number) => new Date(Date.UTC(2026, 9, 12) + Math.round(minutes * 60_000)).toISOString().slice(0, 19);
const times = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
/** Most are near `middle`, and a few are far above it, as waits are. */
const skewed = (roll: () => number, middle: number, spread: number) => middle * Math.exp((roll() + roll() + roll() - 1.5) * spread);

export interface Sample { file: string; about: string; text: () => string; event?: { time: string; label: string }; limit?: number }

export const SAMPLES: Readonly<Record<'Engineering' | 'Anything else', readonly Sample[]>> = {
  Engineering: [
    {
      file: 'requests.csv', about: 'A log of requests', event: { time: '2026-10-12T10:30', label: 'Deploy' }, limit: 500,
      text: () => {
        const roll = dice(17);
        const routes = [['/search', 180], ['/checkout', 240], ['/login', 90], ['/products', 60], ['/reports', 420]] as const;
        return csv('time,route,status,duration_ms', times(2400, (i) => {
          const at = 540 + i * 0.0749;
          const [route, usual] = routes[Math.floor(roll() ** 1.4 * routes.length)]!;
          const slow = at > 630 && route === '/checkout' ? 2.4 : 1;
          const failed = roll() < (slow > 1 ? 0.12 : 0.015);
          return [clock(at), route, failed ? 503 : roll() < 0.04 ? 404 : 200, Math.round(skewed(roll, usual * slow, 1.5))];
        }));
      },
    },
    {
      file: 'cpu.csv', about: 'CPU on four hosts', event: { time: '2026-10-12T14:00', label: 'Nightly job moved' }, limit: 80,
      text: () => { const roll = dice(29); return csv('Time,Host,CPU %', times(96, (i) => i).flatMap((i) => ['web-1', 'web-2', 'db-1', 'jobs-1'].map((host, h) => [clock(i * 15).slice(0, 16), host, Math.min(100, Math.round([34, 31, 48, 12][h]! + Math.sin((i - 30) / 15) * 14 + (host === 'jobs-1' && i > 55 && i < 70 ? 62 : 0) + roll() * 9))] as const))); },
    },
    {
      file: 'deployments.csv', about: 'Deployments, and how each ended',
      text: () => { const roll = dice(41); return csv('Finished,Team,Outcome', times(140, (i) => [clock(i * 620 + roll() * 300).slice(0, 16), ['Checkout', 'Search', 'Platform', 'Mobile'][Math.floor(roll() ** 1.3 * 4)]!, roll() < 0.09 ? 'rolled back' : roll() < 0.06 ? 'failed' : 'succeeded'])); },
    },
    {
      file: 'lead-times.csv', about: 'How long each change took', limit: 7,
      text: () => { const roll = dice(53); return csv('Merged,Team,Lead time (days)', times(260, (i) => [clock(i * 480).slice(0, 10), ['Checkout', 'Search', 'Platform'][i % 3]!, Number(skewed(roll, [4.5, 2.2, 3][i % 3]! * (1 - i / 380), 1.7).toFixed(1))])); },
    },
    {
      file: 'test-runs.csv', about: 'Test suites, run by run',
      text: () => { const roll = dice(67); return csv('Started,Suite,Result,Seconds', times(360, (i) => { const at = i % 4; return [clock(i * 95).slice(0, 16), ['unit', 'browser', 'visual', 'types'][at]!, roll() < [0.01, 0.14, 0.05, 0.02][at]! ? 'failed' : 'passed', Math.round(skewed(roll, [48, 310, 190, 35][at]! * (at === 1 ? 1 + i / 500 : 1), 0.6))]; })); },
    },
    { file: 'service-calls.csv', about: 'Which service calls which', text: () => csv('From,To,Calls', [['web', 'checkout', 900], ['web', 'search', 700], ['web', 'identity', 400], ['checkout', 'billing', 380], ['checkout', 'identity', 420], ['billing', 'ledger', 200], ['search', 'index', 640], ['billing', 'mail', 90]]) },
    { file: 'incident.csv', about: 'What happened in an incident', text: () => csv('Time,What', [['2026-10-18T09:02', 'Error rate passed 5%'], ['2026-10-18T09:05', 'On-call paged'], ['2026-10-18T09:21', 'Deploy rolled back'], ['2026-10-18T09:40', 'Errors back to normal']]) },
    {
      file: 'errors-by-day.csv', about: 'Errors by service and weekday',
      text: () => { const roll = dice(31); return csv('Service,Weekday,Errors', ['checkout', 'search', 'payments', 'accounts', 'mail', 'exports'].flatMap((service, s) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, d) => [service, day, Math.round([14, 9, 11, 5, 3, 6][s]! * (d > 4 ? 0.3 : 1) * (0.6 + roll() * 0.8) + (service === 'checkout' && day === 'Thu' ? 31 : 0) + (service === 'exports' && day === 'Mon' ? 18 : 0))] as const))); },
    },
    {
      file: 'responses.csv', about: 'Size and time of 1,500 responses',
      text: () => { const roll = dice(83); return csv('Kilobytes,Milliseconds', times(1500, (i) => { const size = skewed(roll, i % 5 === 0 ? 420 : 90, 1); return [Math.round(size), Math.round(skewed(roll, 40 + size * 0.5 + (roll() < 0.02 ? 320 : 0), 0.5))]; })); },
    },
    {
      file: 'page-loads.csv', about: 'Load times before and after a change',
      text: () => csv('Page,Before (ms),After (ms)', [['Home', 1900, 1200], ['Search', 2400, 2100], ['Product', 2100, 1650], ['Basket', 1500, 1580], ['Checkout', 3200, 1700], ['Account', 1300, 1250]]),
    },
    {
      file: 'services.csv', about: 'Four numbers for each service',
      text: () => { const roll = dice(97); return csv('Service,Requests,Latency (ms),Errors,Age (days)', ['web', 'search', 'cart', 'checkout', 'identity', 'billing', 'mail', 'index', 'ledger', 'images', 'reviews', 'stock', 'offers', 'returns'].map((name) => { const calls = Math.round(skewed(roll, 900, 1.6)); return [name, calls, Math.round(60 + calls * 0.08 + roll() * 60), Math.round(calls * 0.01 * (0.4 + roll())), Math.round(30 + roll() * 900)]; })); },
    },
    { file: 'source-files.csv', about: 'Lines and commits in each file', text: () => { const roll = dice(3); return csv('File,Lines,Commits', times(42, (i) => { const lines = Math.round(40 + roll() ** 2 * 900); return [`${['cart', 'auth', 'search', 'mail', 'admin', 'pay'][i % 6]}/file${i + 1}.ts`, lines, Math.round(3 + lines * 0.05 * (0.4 + roll()))]; })); } },
  ],
  'Anything else': [
    { file: 'orders.csv', about: 'Orders each day', event: { time: '2026-10-18', label: 'New checkout' }, limit: 800, text: () => { const roll = dice(7); return csv('Day,Orders', times(70, (i) => { const day = new Date(Date.UTC(2026, 7, 22 + i)); return [day.toISOString().slice(0, 10), Math.round((480 + i * 2) * (day.getUTCDay() % 6 === 0 ? 0.7 : 1) + (i > 56 ? 150 : 0) + roll() * 60)]; })); } },
    { file: 'sales.csv', about: 'Sales in three regions', event: { time: '2026-06', label: 'Price change' }, limit: 400, text: () => { const roll = dice(11); return csv('Month,Region,Sales', ['North', 'South', 'East'].flatMap((region, g) => times(12, (i) => [`2026-${pad(i + 1)}`, region, Math.round(220 + g * 90 + i * (18 - g * 14) + roll() * 30)]))); } },
    { file: 'polls.csv', about: 'Several polls on each date', event: { time: '2026-08-11', label: 'Debate' }, limit: 50, text: () => { const roll = dice(5); return csv('Date,Approval', times(180, (i) => [`2026-${pad((Math.floor(i / 15) % 12) + 1)}-${pad((Math.floor(i / 5) % 3) * 10 + 1)}`, Number((44 - i * 0.05 + (i > 110 ? 6 : 0) + (roll() + roll() + roll() - 1.5) * 5).toFixed(1))])); } },
    { file: 'sign-up.csv', about: 'People at each step of signing up', text: () => csv('Step,People', [['Visited', 12400], ['Started', 5200], ['Gave an email', 3900], ['Confirmed it', 2100], ['Made a project', 1750]]) },
    { file: 'scores.csv', about: 'Scores in two years', text: () => csv('Year,Team,Score', [['Design', 7.1, 8.2], ['Platform', 6.4, 6.1], ['Support', 8.3, 7.2], ['Research', 7.6, 7.9], ['Sales', 5.8, 7.4]].flatMap(([team, before, after]) => [[2025, team!, before!], [2026, team!, after!]])) },
    { file: 'cloud-bill.csv', about: 'What each service cost', text: () => csv('Service,Cost', [['Compute', 18200], ['Database', 12100], ['Storage', 7400], ['Network', 5600], ['Search', 4300], ['Logs', 3900], ['Queues', 1800], ['Cache', 1500], ['Email', 900], ['DNS', 200]]) },
    { file: 'cities.csv', about: 'Three numbers for each city', text: () => csv('City,Customers,Rating,Stores', [['Leeds', 420, 4.1, 6], ['York', 180, 4.6, 2], ['Hull', 260, 3.7, 4], ['Bath', 140, 4.7, 2], ['Derby', 310, 3.9, 5], ['Exeter', 200, 4.4, 3], ['Oxford', 390, 4.3, 7], ['Truro', 90, 4.5, 1], ['Bristol', 560, 4.0, 9], ['Norwich', 240, 4.2, 3]]) },
    { file: 'customers.csv', about: 'What 64 customers spent', text: () => { const roll = dice(9); return csv('Customer,Spend', times(64, (i) => [`Customer ${pad(i + 1)}`, Math.round(900 + roll() ** 4 * 48_000)])); } },
    { file: 'budget-change.csv', about: 'Budgets that grew and shrank', text: () => csv('Team,Change', [['Design', 12], ['Platform', -18], ['Support', 7], ['Research', -4], ['Sales', 21], ['Legal', -9]]) },
    { file: 'waiting-times.csv', about: 'Waiting times, and nothing else', limit: 60, text: () => { const roll = dice(21); return csv('Minutes', times(300, () => [Math.round(skewed(roll, 31, 0.9))])); } },
    { file: 'tickets.csv', about: 'Tickets by team and priority', text: () => csv('Team,Priority,Tickets', ['Cart', 'Search', 'Mail', 'Admin'].flatMap((team, t) => ['Low', 'Medium', 'High'].map((level, l) => [team, level, 6 + ((t * 7 + l * 11) % 19)] as const))) },
    { file: 'room-left.csv', about: 'One figure and its target', text: () => 'Used,Target\n68,80' },
  ],
};
