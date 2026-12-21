import { createReadStream, createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { createGunzip, createGzip } from 'node:zlib';
import type { Posting } from './boards.ts';
import { collect, fetchPatiently } from './collect.ts';
import { companies, DIRECTORY } from './directory.ts';
import { reach } from './reach.ts';
import { type Opening, open, openTo, summarize } from './summary.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    postings: { type: 'string', default: 'data/postings.jsonl.gz' },
    limit: { type: 'string' },
  },
});

const start = performance.now();
const [command] = positionals;
if (command === 'collect') await collectPostings(values.postings, Number(values.limit ?? Infinity));
else if (command === 'countries') await countCountries(values.postings);
else {
  console.error('Usage: pnpm collect [--postings=file] [--limit=companies]');
  console.error('       pnpm countries [--postings=file]');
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

async function countCountries(file: string) {
  const openings = new Map<string, Opening>();
  let postings = 0;
  const input = createReadStream(file).pipe(createGunzip());
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    const posting: Posting = JSON.parse(line);
    open(openings, posting, reach(posting));
    postings++;
  }
  const out = lines('data/open.jsonl.gz');
  for (const { board, evidence, ...opening } of openings.values()) {
    const countries = openTo(opening);
    if (countries.length) out.write({ ...opening, countries, evidence });
  }
  await out.close();
  const summary = summarize(postings, openings.values());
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
      `${names.of(code)?.padEnd(22)} ${String(tally.remote).padStart(6)} remote (${share(tally.remote)})  ${String(tally.local).padStart(5)} local  ${String(tally.companies).padStart(5)} companies`,
    );
  console.log(`wrote data/countries.json and data/open.jsonl.gz in ${seconds()} s`);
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
