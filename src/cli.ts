import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { createGunzip, createGzip } from 'node:zlib';
import type { Posting } from './boards.ts';
import { collect, fetchPatiently } from './collect.ts';
import { companies, DIRECTORY } from './directory.ts';
import { daysOpen, type Seen, track } from './history.ts';
import { reach } from './reach.ts';
import { type Opening, open, openTo, summarize } from './summary.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    postings: { type: 'string', default: 'data/postings.jsonl.gz' },
    day: { type: 'string', default: new Date().toISOString().slice(0, 10) },
    limit: { type: 'string' },
  },
});

const HISTORY = 'data/history.jsonl.gz';
const start = performance.now();
const [command] = positionals;
if (command === 'collect') await collectPostings(values.postings, Number(values.limit ?? Infinity));
else if (command === 'countries') await countCountries(values.postings, values.day);
else {
  console.error('Usage: pnpm collect [--postings=file] [--limit=companies]');
  console.error('       pnpm countries [--postings=file] [--day=YYYY-MM-DD]');
  process.exit(1);
}

async function collectPostings(file: string, limit: number) {
  const directory = await fetchPatiently(DIRECTORY);
  if (!directory.ok) throw new Error(`The company directory answered ${directory.status}`);
  const listed = companies(await directory.text()).slice(0, limit);
  const out = lines(file);
  const workplaces = new Map<string, number>();
  let boards = 0;
  let total = 0;
  const write = (postings: Posting[]) => {
    boards++;
    total += postings.length;
    for (const posting of postings) {
      const workplace = posting.workplace ?? 'unstated';
      workplaces.set(workplace, (workplaces.get(workplace) ?? 0) + 1);
      out.write(posting);
    }
    if (boards % 500 === 0) console.log(`${boards} boards read, ${total} postings`);
  };

  const first = await collect(listed, write);
  if (first.failed.length) console.log(`asking ${first.failed.length} boards again, slowly`);
  const again = await collect(
    first.failed.map(({ company }) => company),
    write,
    { concurrency: 1 },
  );
  await out.close();

  for (const { company, error } of again.failed)
    console.log(`failed: ${company.vendor}/${company.slug}: ${error}`);
  const gone = first.missing.length + again.missing.length;
  console.log(
    `${listed.length} companies: ${boards} boards read, ${gone} gone, ${again.failed.length} failed`,
  );
  console.log(
    `${total} postings: ${[...workplaces].map(([name, count]) => `${count} ${name}`).join(', ')}`,
  );
  console.log(`wrote ${file} in ${seconds()} s`);
}

async function countCountries(file: string, day: string) {
  const openings = new Map<string, Opening>();
  let postings = 0;
  for await (const posting of read<Posting>(file)) {
    open(openings, posting, reach(posting));
    postings++;
  }

  const history = new Map<string, Seen>();
  for await (const { key, ...seen } of read<Seen & { key: string }>(HISTORY))
    history.set(key, seen);
  track(history, day, openings);
  const kept = lines(HISTORY);
  for (const [key, seen] of history) kept.write({ key, ...seen });
  await kept.close();
  for (const [key, opening] of openings) {
    const seen = history.get(key);
    if (!seen) continue;
    opening.days = daysOpen(seen, day);
    opening.reposts = seen.reposts;
  }
  const jobs = [...openings.values()]
    .filter((opening) => openTo(opening).length)
    .map(
      ({
        company,
        title,
        team,
        url,
        days,
        reposts,
        remote,
        anywhere,
        countries,
        places,
        quotes,
      }) => ({
        company,
        title,
        team,
        url,
        days,
        reposts,
        remote,
        anywhere,
        countries: anywhere ? [] : openTo({ anywhere, countries }),
        places,
        quotes,
      }),
    );
  writeFileSync('data/jobs.json', JSON.stringify(jobs));
  const summary = { day, ...summarize(postings, openings.values()) };
  writeFileSync('data/countries.json', `${JSON.stringify(summary, null, 2)}\n`);

  const names = new Intl.DisplayNames(['es'], { type: 'region' });
  const share = (count: number) => `${((100 * count) / summary.remote).toFixed(1)}%`;
  console.log(
    `${summary.postings} postings, ${summary.openings} jobs, ${summary.remote} remote, ${summary.anywhere} (${share(summary.anywhere)}) open anywhere`,
  );
  for (const [code, tally] of Object.entries(summary.countries).sort(
    ([, a], [, b]) => b.remote - a.remote,
  ))
    console.log(
      `${names.of(code)?.padEnd(22)} ${String(tally.remote).padStart(6)} remote (${share(tally.remote)})  ${String(tally.stale).padStart(5)} open 90+ days  ${String(tally.local).padStart(5)} local  ${String(tally.companies).padStart(5)} companies`,
    );
  console.log(`wrote data/countries.json, data/jobs.json and ${HISTORY} in ${seconds()} s`);
}

async function* read<T>(file: string): AsyncGenerator<T> {
  if (!existsSync(file)) return;
  const input = createReadStream(file).pipe(createGunzip());
  for await (const line of createInterface({ input, crlfDelay: Infinity })) yield JSON.parse(line);
}

function lines(file: string) {
  mkdirSync(dirname(file), { recursive: true });
  const gzip = createGzip();
  const written = pipeline(gzip, createWriteStream(file));
  return {
    write: (value: unknown) =>
      gzip.write(`${JSON.stringify(value).replace(/[\u2028\u2029]/g, escapeSeparator)}\n`),
    close: () => {
      gzip.end();
      return written;
    },
  };
}

function escapeSeparator(separator: string) {
  return `\\u${separator.charCodeAt(0).toString(16)}`;
}

function seconds() {
  return Math.round((performance.now() - start) / 1000);
}
