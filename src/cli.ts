import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { createGzip } from 'node:zlib';
import type { Posting } from './boards.ts';
import { collect, fetchPatiently } from './collect.ts';
import { companies, DIRECTORY } from './directory.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'data/postings.jsonl.gz' },
    limit: { type: 'string' },
  },
});

if (positionals[0] !== 'collect') {
  console.error('Usage: pnpm collect [--out=data/postings.jsonl.gz] [--limit=companies]');
  process.exit(1);
}

const start = performance.now();
const directory = await fetchPatiently(DIRECTORY);
if (!directory.ok) throw new Error(`The company directory answered ${directory.status}`);
const listed = companies(await directory.text()).slice(0, Number(values.limit ?? Infinity));

mkdirSync(dirname(values.out), { recursive: true });
const gzip = createGzip();
const written = pipeline(gzip, createWriteStream(values.out));
const workplaces = new Map<string, number>();
let boards = 0;
let total = 0;

const first = await collect(listed, write);
if (first.failed.length) console.log(`asking ${first.failed.length} boards again, slowly`);
const again = await collect(
  first.failed.map(({ company }) => company),
  write,
  { concurrency: 1 },
);
const missing = [...first.missing, ...again.missing];
const { failed } = again;
gzip.end();
await written;

for (const { company, error } of failed)
  console.log(`failed: ${company.vendor}/${company.slug}: ${error}`);
console.log(
  `${listed.length} companies: ${boards} boards read, ${missing.length} gone, ${failed.length} failed`,
);
console.log(
  `${total} postings: ${[...workplaces].map(([name, count]) => `${count} ${name}`).join(', ')}`,
);
console.log(`wrote ${values.out} in ${Math.round((performance.now() - start) / 1000)} s`);

function write(postings: Posting[]) {
  boards++;
  total += postings.length;
  for (const posting of postings) {
    const workplace = posting.workplace ?? 'unstated';
    workplaces.set(workplace, (workplaces.get(workplace) ?? 0) + 1);
    gzip.write(`${JSON.stringify(posting).replace(/[\u2028\u2029]/g, escapeSeparator)}\n`);
  }
  if (boards % 500 === 0) console.log(`${boards} boards read, ${total} postings`);
}

function escapeSeparator(separator: string) {
  return `\\u${separator.charCodeAt(0).toString(16)}`;
}
