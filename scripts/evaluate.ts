import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { createGunzip } from 'node:zlib';
import type { Posting } from '../src/boards.ts';
import { reach } from '../src/reach.ts';
import { openTo } from '../src/summary.ts';

type Label = { key: string; set: string; countries: string[]; unclear: boolean };
type Score = { found: number; open: Counts; countries: Counts; ecuador: Counts; misses: string[] };
type Counts = { right: number; extra: number; missed: number };

const { values } = parseArgs({
  options: { postings: { type: 'string', default: 'data/postings.jsonl.gz' } },
});
const labels = new Map(
  readFileSync('eval/labels.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((line): [string, Label] => {
      const label: Label = JSON.parse(line);
      return [label.key, label];
    }),
);
const counts = (): Counts => ({ right: 0, extra: 0, missed: 0 });
const scores = new Map<string, Score>();
const tally = (into: Counts, predicted: boolean, truth: boolean) => {
  if (predicted && truth) into.right++;
  else if (predicted) into.extra++;
  else if (truth) into.missed++;
};

const input = createReadStream(values.postings).pipe(createGunzip());
for await (const line of createInterface({ input, crlfDelay: Infinity })) {
  const posting: Posting = JSON.parse(line);
  const label = labels.get(`${posting.vendor}/${posting.board}/${posting.id}`);
  if (!label) continue;
  const score = scores.get(label.set) ?? {
    found: 0,
    open: counts(),
    countries: counts(),
    ecuador: counts(),
    misses: [],
  };
  scores.set(label.set, score);
  const predicted = new Set(openTo(reach(posting)));
  const truth = new Set(label.countries);
  score.found++;
  tally(score.open, predicted.size > 0, truth.size > 0);
  for (const code of new Set([...predicted, ...truth]))
    tally(score.countries, predicted.has(code), truth.has(code));
  tally(score.ecuador, predicted.has('EC'), truth.has('EC'));
  const same = predicted.size === truth.size && [...truth].every((code) => predicted.has(code));
  if (!same) score.misses.push(`${label.key}${label.unclear ? ' (unclear)' : ''}`);
}

const percent = (part: number, whole: number) =>
  whole ? `${((100 * part) / whole).toFixed(1)}%` : '-';
const line = (name: string, { right, extra, missed }: Counts) =>
  `  ${name.padEnd(10)} precision ${percent(right, right + extra).padStart(6)}   recall ${percent(right, right + missed).padStart(6)}`;
for (const [set, score] of scores) {
  console.log(`${set}: ${score.found} of the labeled postings found`);
  console.log(line('open', score.open));
  console.log(line('countries', score.countries));
  console.log(line('Ecuador', score.ecuador));
  for (const miss of score.misses) console.log(`  differs: ${miss}`);
}
