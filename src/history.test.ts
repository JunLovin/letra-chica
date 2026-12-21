import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysOpen, type Seen, track } from './history.ts';

const jobs = (entries: Record<string, string | undefined>) =>
  new Map(Object.entries(entries).map(([key, published]) => [key, { published }]));

test('remembers when each job was first and last seen', () => {
  const history = new Map<string, Seen>();
  track(history, '2026-12-01', jobs({ engineer: '2026-10-01T09:00:00Z', designer: undefined }));
  track(history, '2026-12-02', jobs({ engineer: '2026-10-01T09:00:00Z' }));
  assert.deepEqual(history.get('engineer'), {
    firstSeen: '2026-12-01',
    lastSeen: '2026-12-02',
    published: '2026-10-01T09:00:00Z',
    lastPublished: '2026-10-01T09:00:00Z',
    reposts: 0,
  });
  assert.equal(history.get('designer')?.lastSeen, '2026-12-01');
});

test('counts a job that comes back with a newer date as reposted, once per repost', () => {
  const history = new Map<string, Seen>();
  track(history, '2026-09-01', jobs({ analyst: '2026-08-01T00:00:00Z' }));
  track(history, '2026-10-01', jobs({ analyst: '2026-09-28T00:00:00Z' }));
  track(history, '2026-10-02', jobs({ analyst: '2026-09-28T00:00:00Z' }));
  track(history, '2026-11-01', jobs({ analyst: '2026-10-30T00:00:00Z' }));
  const analyst = history.get('analyst');
  assert.equal(analyst?.reposts, 2);
  assert.equal(analyst?.published, '2026-08-01T00:00:00Z');
  assert.equal(analyst && daysOpen(analyst, '2026-11-01'), 92);
});

test('counts the days open from the earlier of publication and first sight', () => {
  const seen: Seen = {
    firstSeen: '2026-12-01',
    lastSeen: '2026-12-21',
    published: undefined,
    lastPublished: undefined,
    reposts: 0,
  };
  assert.equal(daysOpen(seen, '2026-12-21'), 20);
  assert.equal(daysOpen({ ...seen, published: '2026-11-21T12:00:00Z' }, '2026-12-21'), 29);
});

test('forgets jobs gone for half a year', () => {
  const history = new Map<string, Seen>();
  track(history, '2026-01-01', jobs({ old: '2025-12-01T00:00:00Z' }));
  track(history, '2026-06-30', jobs({ fresh: '2026-06-29T00:00:00Z' }));
  assert.equal(history.has('old'), true);
  track(history, '2026-07-01', jobs({}));
  assert.equal(history.has('old'), false);
  assert.equal(history.has('fresh'), true);
});
