import assert from 'node:assert/strict';
import { test } from 'node:test';
import { age, byCompany, highlighter, type Job, matches } from './jobs.ts';

const job = (fields: Partial<Job>): Job => ({
  company: 'Acme',
  title: 'Engineer',
  team: undefined,
  url: 'https://jobs/1',
  days: 10,
  reposts: 0,
  remote: true,
  anywhere: false,
  countries: ['EC'],
  offices: [],
  places: [],
  quotes: [],
  ...fields,
});

const filter = { country: 'EC', kind: 'remote' as const, query: '', recent: false };

test('keeps the jobs open to the country, of the kind asked for', () => {
  assert.equal(matches(job({}), filter), true);
  assert.equal(matches(job({ countries: ['PE'] }), filter), false);
  assert.equal(matches(job({ countries: [], anywhere: true }), filter), true);
  assert.equal(matches(job({ remote: false }), filter), false);
  assert.equal(matches(job({ remote: false }), { ...filter, kind: 'local' }), false);
  assert.equal(
    matches(job({ remote: false, offices: ['EC'] }), { ...filter, kind: 'local' }),
    true,
  );
  assert.equal(matches(job({}), { ...filter, kind: 'local' }), false);
});

test('searches titles and companies without minding accents or case', () => {
  const designer = job({ title: 'Diseñador Senior', company: 'Órbita' });
  assert.equal(matches(designer, { ...filter, query: 'disenador orbita' }), true);
  assert.equal(matches(designer, { ...filter, query: 'engineer' }), false);
});

test('keeps only this month when asked', () => {
  assert.equal(matches(job({ days: 45 }), { ...filter, recent: true }), false);
  assert.equal(matches(job({ days: 12 }), { ...filter, recent: true }), true);
});

test('groups by company, freshest first', () => {
  const groups = byCompany([
    job({ company: 'Old', days: 400 }),
    job({ company: 'Acme', days: 30 }),
    job({ company: 'Acme', days: 2 }),
  ]);
  assert.deepEqual(
    groups.map(({ company, jobs }) => [company, jobs.map(({ days }) => days)]),
    [
      ['Acme', [2, 30]],
      ['Old', [400]],
    ],
  );
});

test('says how long ago in Spanish', () => {
  assert.equal(age(0), 'hoy');
  assert.equal(age(1), 'ayer');
  assert.equal(age(12), 'hace 12 días');
  assert.equal(age(95), 'hace 3 meses');
  assert.equal(age(800), 'hace 2 años');
});

test('marks the words that open a job to the country, safely', () => {
  const mark = highlighter('EC');
  assert.equal(
    mark('Open to candidates in Latin America & Ecuador <b>'),
    'Open to candidates in <mark>Latin America</mark> &amp; <mark>Ecuador</mark> &lt;b&gt;',
  );
  assert.equal(mark('Trabajo remoto desde Perú'), 'Trabajo remoto desde Perú');
  assert.equal(mark('Remote - LATAM'), 'Remote - <mark>LATAM</mark>');
  assert.equal(highlighter('EC', false)('Global Head, LATAM'), 'Global Head, <mark>LATAM</mark>');
});
