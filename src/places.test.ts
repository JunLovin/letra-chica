import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countriesIn, LATAM } from './places.ts';

const sorted = (text: string) => countriesIn(text).sort();

test('reads countries in English, Spanish and Portuguese, with or without accents', () => {
  assert.deepEqual(sorted('Perú, Chile y Argentina'), ['AR', 'CL', 'PE']);
  assert.deepEqual(sorted('Estados Unidos'), ['US']);
  assert.deepEqual(sorted('Brasil or Mexico'), ['BR', 'MX']);
  assert.deepEqual(sorted('Guinea-Bissau'), ['GW']);
  assert.deepEqual(sorted('Germany'), ['DE']);
});

test('reads cities and US states', () => {
  assert.deepEqual(sorted('Bogota, Colombia'), ['CO']);
  assert.deepEqual(sorted('São Paulo'), ['BR']);
  assert.deepEqual(sorted('Ciudad de México'), ['MX']);
  assert.deepEqual(sorted('Austin, TX'), ['US']);
  assert.deepEqual(sorted('New Jersey'), ['US']);
});

test('expands regions', () => {
  assert.deepEqual(sorted('Remote - LATAM'), [...LATAM].sort());
  assert.deepEqual(sorted('South America'), [
    'AR',
    'BO',
    'BR',
    'CL',
    'CO',
    'EC',
    'PE',
    'PY',
    'UY',
    'VE',
  ]);
  assert.deepEqual(sorted('North America'), ['CA', 'US']);
  assert.deepEqual(sorted('Remote, AMER'), [...LATAM, 'CA', 'US'].sort());
  assert.deepEqual(sorted('Remote - EMEA'), ['ZZ']);
});

test('reads country codes only where they mean a country', () => {
  assert.deepEqual(sorted('based in the U.S. or the UK'), ['GB', 'US']);
  assert.deepEqual(sorted('ABOUT US'), []);
  assert.deepEqual(sorted('join us'), []);
  assert.deepEqual(sorted('US$36 an hour'), []);
});

test('leaves names that mean more than one place', () => {
  assert.deepEqual(sorted('Georgia'), []);
  assert.deepEqual(sorted('America/New_York'), []);
});

test('keeps the countries a region is narrowed to, unless they are only examples', () => {
  assert.deepEqual(sorted('Americas (USA or Canada)'), ['CA', 'US']);
  assert.deepEqual(sorted('first hire in Brazil for a company expanding across Latin America'), [
    'BR',
  ]);
  assert.deepEqual(sorted('100% remote in LATAM with preference in Chile'), [...LATAM].sort());
});
