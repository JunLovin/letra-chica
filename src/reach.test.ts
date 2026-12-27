import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LATAM } from './places.ts';
import { reach } from './reach.ts';

const posting = ({
  title = 'Engineer',
  places = ['Remote'],
  workplace = undefined,
  text = '',
}: {
  title?: string;
  places?: string[];
  workplace?: 'remote' | 'hybrid' | 'onsite' | undefined;
  text?: string;
}) => reach({ title, places, workplace, text });

const everyLatam = [...LATAM].sort();

test('reads the region a posting names', () => {
  const found = posting({ places: ['Remote - LATAM'] });
  assert.deepEqual(found.countries, everyLatam);
  assert.equal(found.remote, true);
});

test('reads where candidates must live from the description', () => {
  assert.deepEqual(
    posting({ text: 'You must be authorized to work in the United States.' }).countries,
    ['US'],
  );
  assert.deepEqual(
    posting({ text: 'About the role\nCandidates must be physically located within LATAM.' })
      .countries,
    everyLatam,
  );
  assert.deepEqual(
    posting({ text: 'This is a full-time remote position from Latin America only.' }).countries,
    everyLatam,
  );
});

test('narrows a region to the countries the description lists', () => {
  assert.deepEqual(
    posting({
      places: ['Remote - LATAM'],
      text: 'We are able to hire in the following countries:\nBrazil\nMexico\nColombia\n',
    }).countries,
    ['BR', 'CO', 'MX'],
  );
});

test('adds the countries the description opens beyond the board location', () => {
  assert.deepEqual(
    posting({
      places: ['United States'],
      text: 'We also hire candidates based in Argentina or Uruguay.',
    }).countries,
    ['AR', 'US', 'UY'],
  );
});

test('reads a location line inside the description', () => {
  assert.deepEqual(
    posting({ text: 'Location: Remote (Latin America)\nWhat you will do' }).countries,
    everyLatam,
  );
});

test('ignores customers, pay, pay tables and export rules', () => {
  const found = posting({
    text: [
      'Our customers in Brazil love working with us.',
      'The salary range for US-based candidates is $100,000 to $120,000.',
      'Final offers depend on location, and we typically hire within these bands:',
      'United States: $119,900',
      'United Kingdom: £80,000',
      'Under U.S. export controls, we cannot hire citizens or residents of Cuba, Iran or Syria.',
    ].join('\n'),
  });
  assert.deepEqual(found.countries, []);
  assert.equal(found.anywhere, false);
});

test('tells open to anywhere from anywhere in one country', () => {
  assert.equal(posting({ places: ['Worldwide - Remote'] }).anywhere, true);
  assert.equal(posting({ places: ['Remote Philippines', 'Remote International'] }).anywhere, true);
  assert.equal(posting({ text: 'You can work from anywhere in the world.' }).anywhere, true);
  const country = posting({ text: 'You can work from anywhere in the US.' });
  assert.equal(country.anywhere, false);
  assert.deepEqual(country.countries, ['US']);
});

test('takes "global" and "international" as anywhere only beside remote work or hiring', () => {
  for (const place of [
    'Global',
    'International',
    'Distributed, Global',
    'Remote - Global - Eastern Time Zone',
    'Remote - International (Contractor)',
    'This is a globally remote role.',
  ])
    assert.equal(posting({ places: [place] }).anywhere, true, place);
  assert.equal(
    posting({ text: 'We recruit on a global basis and set a high standard.' }).anywhere,
    true,
  );

  for (const place of [
    'Hillel International',
    'MoneyHero Global Limited',
    'Global HQ',
    '0763||International Dr - Orlando - FL - Dispensary',
    'Daily onsite presence at our San Jose headquarters plus <10% of domestic and international travel.',
  ])
    assert.equal(posting({ places: ['Chicago, IL', place] }).anywhere, false, place);
  for (const text of [
    'Residence near a major metropolitan area with an international airport.',
    'We hire based on talent, and we’re proud of our global perspective.',
    'Remote from home, with international travel twice a year.',
  ])
    assert.equal(posting({ text }).anywhere, false, text);
});

test('does not take anywhere in a smaller area as anywhere', () => {
  for (const place of [
    'Anywhere in Québec',
    'Anywhere from NY to DC',
    'Remote, based anywhere in the West or Mountain West Regions',
    'Open to any location across the Davidson footprint',
  ])
    assert.equal(posting({ places: [place] }).anywhere, false, place);
  assert.equal(posting({ places: ['Remote (Anywhere in the world)'] }).anywhere, true);
});

test('reads a region in the title only when the title says remote', () => {
  assert.deepEqual(
    posting({ title: 'Customer Success Manager, LATAM', places: ['Mexico'] }).countries,
    ['MX'],
  );
  assert.deepEqual(
    posting({ title: 'Engineer (Remote, Latin America)', places: ['Brazil'] }).countries,
    everyLatam,
  );
});

test('keeps places it cannot name out of Latin America', () => {
  assert.deepEqual(posting({ places: ['Remote - Austin'] }).countries, ['ZZ']);
  assert.deepEqual(posting({ places: ['Remote'] }).countries, []);
});

test('counts an office job for the country of the office', () => {
  const found = posting({ places: ['Bogotá, Colombia'], workplace: 'onsite' });
  assert.deepEqual(found.countries, ['CO']);
  assert.deepEqual(found.offices, ['CO']);
  assert.equal(found.remote, false);
});

test('keeps the countries a description mentions out of the offices', () => {
  const found = posting({
    places: ['London, United Kingdom'],
    workplace: 'onsite',
    text: 'You will be based in London and work with candidates based in Latin America.',
  });
  assert.deepEqual(found.offices, ['GB']);
  assert.ok(found.countries.includes('EC'));
});

test('reads small towns that share a name with a country as towns', () => {
  assert.deepEqual(
    posting({
      places: ['Indianapolis, IN'],
      text: 'Can be located in New Palestine, Greensburg, Peru, Carmel, Lebanon, Bedford, or surrounding areas.',
    }).countries,
    ['US'],
  );
});

test('ignores experience, markets and what the company is', () => {
  const found = posting({
    places: ['London'],
    text: [
      'Experience hiring across multiple regions (EMEA, Americas, APAC).',
      'You will grow our Latin American markets.',
      'Acme is a Barcelona-based venture studio with partners in Mexico.',
    ].join('\n'),
  });
  assert.deepEqual(found.countries, ['ZZ']);
});

test('ignores where the current team happens to be', () => {
  assert.deepEqual(
    posting({
      places: ['United States'],
      text: "We're a team of 200 located throughout the United States and South America.",
    }).countries,
    ['US'],
  );
  assert.deepEqual(
    posting({
      places: ['Remote EMEA'],
      text: 'A multinational team located across Europe, India and Argentina.',
    }).countries,
    ['ZZ'],
  );
});

test('lets the description restrict a worldwide location', () => {
  const found = posting({
    places: ['Remote, Worldwide'],
    text: 'A candidate must be based in the U.S.',
  });
  assert.equal(found.anywhere, false);
  assert.deepEqual(found.countries, ['US']);
});

test('narrows a region to the countries the description names, offices included', () => {
  assert.deepEqual(
    posting({
      text: [
        'Location: Remote LATAM | Hybrid Canada',
        'Remote work is available from Brazil, Argentina or Colombia, and a hybrid setup in Vancouver, Canada.',
      ].join('\n'),
    }).countries,
    ['AR', 'BR', 'CA', 'CO'],
  );
});

test('takes a job placed only in a region as remote, unless the board says otherwise', () => {
  assert.equal(posting({ places: ['Latin America'] }).remote, true);
  assert.equal(posting({ places: ['Latin America'], workplace: 'hybrid' }).remote, false);
  assert.equal(posting({ places: ['Bogotá, Colombia'] }).remote, false);
});
