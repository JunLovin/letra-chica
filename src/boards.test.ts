import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decode, plain, postings } from './boards.ts';

test('turns escaped HTML into plain lines', () => {
  assert.equal(
    decode('&lt;p&gt;Tom &amp;amp; Jerry&#39;s &#x2014; caf&eacute;&lt;/p&gt;'),
    "<p>Tom &amp; Jerry's — café</p>",
  );
  assert.equal(
    decode('Bogot&aacute;, Espa&Ntilde;a, S&atilde;o Paulo &rsquo;26 &bogus;'),
    'Bogotá, EspaÑa, São Paulo ’26 &bogus;',
  );
  assert.equal(
    plain('<div><p>Open to <b>LATAM</b>&nbsp;only.</p><ul><li>One</li><li>Two</li></ul></div>'),
    'Open to LATAM only.\nOne\nTwo',
  );
});

test('reads a Greenhouse board', () => {
  const [posting] = postings(
    { vendor: 'greenhouse', slug: 'acme', name: 'Acme' },
    {
      jobs: [
        {
          id: 42,
          title: 'Backend Engineer',
          absolute_url: 'https://job-boards.greenhouse.io/acme/jobs/42',
          location: { name: 'Remote - LATAM' },
          offices: [{ name: 'Colombia' }, { name: 'Remote - LATAM' }],
          departments: [{ name: 'Engineering' }],
          first_published: '2026-11-02T10:00:00-05:00',
          updated_at: '2026-12-01T10:00:00-05:00',
          content: '&lt;p&gt;Work from anywhere in Latin America.&lt;/p&gt;',
        },
      ],
    },
  );
  assert.deepEqual(posting, {
    vendor: 'greenhouse',
    board: 'acme',
    company: 'Acme',
    id: '42',
    title: 'Backend Engineer',
    team: 'Engineering',
    url: 'https://job-boards.greenhouse.io/acme/jobs/42',
    places: ['Remote - LATAM', 'Colombia'],
    workplace: undefined,
    published: '2026-11-02T10:00:00-05:00',
    text: 'Work from anywhere in Latin America.',
  });
});

test('reads a Lever board', () => {
  const [posting] = postings({ vendor: 'lever', slug: 'orbit', name: 'Orbit' }, [
    {
      id: 'a1',
      text: 'Data Analyst',
      hostedUrl: 'https://jobs.lever.co/orbit/a1',
      categories: { location: 'Quito', team: 'Data', allLocations: ['Quito', 'Lima'] },
      country: 'EC',
      workplaceType: 'remote',
      createdAt: Date.UTC(2026, 10, 2),
      descriptionPlain: 'Join us.',
      lists: [{ text: 'Requirements', content: '<li>SQL</li><li>Spanish</li>' }],
      additionalPlain: '',
    },
  ]);
  assert.deepEqual(posting?.places, ['Quito', 'Lima', 'Ecuador']);
  assert.equal(posting?.workplace, 'remote');
  assert.equal(posting?.published, '2026-11-02T00:00:00.000Z');
  assert.equal(posting?.text, 'Join us.\nRequirements\nSQL\nSpanish');
});

test('reads an Ashby board and skips unlisted jobs', () => {
  const found = postings(
    { vendor: 'ashby', slug: 'nimbus', name: 'Nimbus' },
    {
      jobs: [
        {
          id: 'b2',
          title: 'Designer',
          jobUrl: 'https://jobs.ashbyhq.com/nimbus/b2',
          department: 'Design',
          location: 'Mexico City',
          address: { postalAddress: { addressCountry: 'Mexico' } },
          secondaryLocations: [
            { location: 'Bogotá', address: { postalAddress: { addressCountry: 'Colombia' } } },
          ],
          isListed: true,
          isRemote: true,
          publishedAt: '2026-12-01T00:00:00.000+00:00',
          descriptionPlain: 'Remote in the Americas.',
        },
        {
          id: 'b3',
          title: 'Hidden',
          jobUrl: 'https://jobs.ashbyhq.com/nimbus/b3',
          isListed: false,
        },
      ],
    },
  );
  assert.equal(found.length, 1);
  assert.deepEqual(found[0]?.places, ['Mexico City', 'Mexico', 'Bogotá', 'Colombia']);
  assert.equal(found[0]?.workplace, 'remote');
});
