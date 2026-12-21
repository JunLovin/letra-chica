import assert from 'node:assert/strict';
import { test } from 'node:test';
import { companies, parseCsv } from './directory.ts';

test('reads quoted fields with commas, quotes and Windows line ends', () => {
  assert.deepEqual(parseCsv('a,"b, c","say ""hi"""\r\n1,,3\n'), [
    ['a', 'b, c', 'say "hi"'],
    ['1', '', '3'],
  ]);
});

test('keeps a last row without a line end', () => {
  assert.deepEqual(parseCsv('a,b\n1,2'), [
    ['a', 'b'],
    ['1', '2'],
  ]);
});

test('lists the companies on job boards it can read', () => {
  const csv = [
    'board_slug,ats_vendor,company_name,last_crawled',
    'acme,greenhouse,"Acme, Inc.",2026-07-12',
    'zeta,workday,Zeta,2026-07-12',
    ',lever,Nameless,2026-07-12',
    'orbit,ashby,,2026-07-12',
  ].join('\n');
  assert.deepEqual(companies(csv), [
    { vendor: 'greenhouse', slug: 'acme', name: 'Acme, Inc.' },
    { vendor: 'ashby', slug: 'orbit', name: 'orbit' },
  ]);
});
