import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import type { Posting } from './boards.ts';
import { collect } from './collect.ts';

const requests: string[] = [];
const server = createServer((request, response) => {
  const url = request.url ?? '';
  requests.push(url);
  const tries = requests.filter((seen) => seen === url).length;
  if (url === '/lever/busy' && tries < 3) {
    response.statusCode = 503;
    return response.end();
  }
  if (url === '/ashby/dropped' && tries === 1) return request.socket.destroy();
  if (url === '/greenhouse/limited' && tries === 1) {
    response.statusCode = 429;
    response.setHeader('retry-after', '0');
    return response.end();
  }
  if (url === '/lever/gone') {
    response.statusCode = 404;
    return response.end();
  }
  if (url === '/greenhouse/garbled') return response.end('<html>');
  response.setHeader('content-type', 'application/json');
  if (url.startsWith('/greenhouse/'))
    return response.end(
      JSON.stringify({ jobs: [{ id: 1, title: 'Engineer', absolute_url: 'https://acme/1' }] }),
    );
  if (url.startsWith('/lever/'))
    return response.end(
      JSON.stringify([{ id: 'a', text: 'Analyst', hostedUrl: 'https://busy/a' }]),
    );
  response.end(
    JSON.stringify({ jobs: [{ id: 'b', title: 'Designer', jobUrl: 'https://drop/b' }] }),
  );
}).listen(0);
await once(server, 'listening');
const origin = `http://localhost:${(server.address() as AddressInfo).port}`;
const boards = {
  greenhouse: (slug: string) => `${origin}/greenhouse/${slug}`,
  lever: (slug: string) => `${origin}/lever/${slug}`,
  ashby: (slug: string) => `${origin}/ashby/${slug}`,
};

after(() => server.close());

test('reads every board, waits out busy ones and reports the rest', async () => {
  const found: Posting[] = [];
  const { missing, failed } = await collect(
    [
      { vendor: 'greenhouse', slug: 'acme', name: 'Acme' },
      { vendor: 'greenhouse', slug: 'limited', name: 'Limited' },
      { vendor: 'lever', slug: 'busy', name: 'Busy' },
      { vendor: 'ashby', slug: 'dropped', name: 'Dropped' },
      { vendor: 'lever', slug: 'gone', name: 'Gone' },
      { vendor: 'greenhouse', slug: 'garbled', name: 'Garbled' },
    ],
    (postings) => found.push(...postings),
    { boards, concurrency: 2 },
  );
  assert.deepEqual(found.map((posting) => `${posting.company}: ${posting.title}`).sort(), [
    'Acme: Engineer',
    'Busy: Analyst',
    'Dropped: Designer',
    'Limited: Engineer',
  ]);
  assert.deepEqual(
    missing.map((company) => company.slug),
    ['gone'],
  );
  assert.deepEqual(
    failed.map(({ company }) => company.slug),
    ['garbled'],
  );
  assert.equal(requests.filter((url) => url === '/lever/busy').length, 3);
  assert.equal(requests.filter((url) => url === '/greenhouse/limited').length, 2);
});
