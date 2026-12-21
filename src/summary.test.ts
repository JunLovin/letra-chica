import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Posting } from './boards.ts';
import type { Reach } from './reach.ts';
import { type Opening, open, summarize } from './summary.ts';

const posting = (board: string, title: string, published: string): Posting => ({
  vendor: 'lever',
  board,
  company: board,
  id: `${board}-${published}`,
  title,
  team: undefined,
  url: `https://jobs/${board}/${published}`,
  places: [],
  workplace: undefined,
  published,
  text: '',
});

const reach = (remote: boolean, anywhere: boolean, countries: string[]): Reach => ({
  remote,
  anywhere,
  countries,
  offices: remote ? [] : countries,
  places: ['Remote'],
  quotes: ['why'],
});

test('merges copies of one job and counts it once per country', () => {
  const openings = new Map<string, Opening>();
  open(openings, posting('acme', 'Engineer', '2026-12-01'), reach(true, false, ['EC']));
  open(openings, posting('acme', 'Engineer ', '2026-11-01'), reach(true, false, ['PE']));
  open(openings, posting('acme', 'Designer', '2026-12-02'), reach(true, true, []));
  open(openings, posting('orbit', 'Analyst', '2026-12-03'), reach(false, false, ['EC']));
  open(openings, posting('nimbus', 'Lawyer', '2026-12-04'), reach(true, false, ['US']));
  const designer = openings.get('lever/acme/designer');
  if (designer) designer.days = 120;

  const engineer = openings.get('lever/acme/engineer');
  assert.deepEqual(engineer?.countries, ['EC', 'PE']);
  assert.equal(engineer?.published, '2026-11-01');
  assert.deepEqual(openings.get('lever/nimbus/lawyer')?.quotes, []);

  const summary = summarize(5, openings.values());
  assert.equal(summary.postings, 5);
  assert.equal(summary.openings, 4);
  assert.equal(summary.remote, 3);
  assert.equal(summary.anywhere, 1);
  assert.deepEqual(summary.countries.EC, { remote: 2, local: 1, companies: 2, stale: 1 });
  assert.deepEqual(summary.countries.PE, { remote: 2, local: 0, companies: 1, stale: 1 });
  assert.deepEqual(summary.countries.BR, { remote: 1, local: 0, companies: 1, stale: 1 });
  assert.equal(summary.countries.US, undefined);
});
