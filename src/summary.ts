import type { Posting } from './boards.ts';
import { LATAM } from './places.ts';
import type { Reach } from './reach.ts';

export type Opening = Reach & {
  board: string;
  company: string;
  title: string;
  team: string | undefined;
  url: string;
  published: string | undefined;
  days: number | undefined;
  reposts: number;
};

export type Tally = { remote: number; local: number; companies: number; stale: number };

const STALE_DAYS = 90;

export type Summary = {
  postings: number;
  openings: number;
  remote: number;
  anywhere: number;
  countries: Record<string, Tally>;
};

export function open(openings: Map<string, Opening>, posting: Posting, found: Reach) {
  const board = `${posting.vendor}/${posting.board}`;
  const key = `${board}/${posting.title.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  const shown = openTo(found).length > 0;
  const places = shown ? found.places : [];
  const quotes = shown ? found.quotes : [];
  const seen = openings.get(key);
  if (!seen) {
    const { company, title, team, url, published } = posting;
    openings.set(key, {
      ...found,
      places,
      quotes,
      board,
      company,
      title,
      team,
      url,
      published,
      days: undefined,
      reposts: 0,
    });
    return;
  }
  seen.remote ||= found.remote;
  seen.anywhere ||= found.anywhere;
  seen.countries = [...new Set([...seen.countries, ...found.countries])].sort();
  seen.offices = [...new Set([...seen.offices, ...found.offices])].sort();
  if (!seen.places.length && !seen.quotes.length) Object.assign(seen, { places, quotes });
  if (Date.parse(posting.published ?? '') < Date.parse(seen.published ?? '')) {
    seen.published = posting.published;
    seen.url = posting.url;
  }
}

export function summarize(postings: number, openings: Iterable<Opening>) {
  const companies = new Map(LATAM.map((code) => [code, new Set<string>()]));
  const summary: Summary = {
    postings,
    openings: 0,
    remote: 0,
    anywhere: 0,
    countries: Object.fromEntries(
      LATAM.map((code) => [code, { remote: 0, local: 0, companies: 0, stale: 0 }]),
    ),
  };
  for (const opening of openings) {
    summary.openings++;
    if (opening.remote) summary.remote++;
    if (opening.anywhere) summary.anywhere++;
    for (const code of openTo(opening)) {
      const tally = summary.countries[code];
      if (!tally) continue;
      if (opening.remote) tally.remote++;
      else if (opening.offices.includes(code)) tally.local++;
      else continue;
      if (opening.remote && (opening.days ?? 0) > STALE_DAYS) tally.stale++;
      companies.get(code)?.add(opening.board);
    }
  }
  for (const [code, tally] of Object.entries(summary.countries))
    tally.companies = companies.get(code)?.size ?? 0;
  return summary;
}

export function openTo(reach: Pick<Reach, 'anywhere' | 'countries'>) {
  return reach.anywhere ? LATAM : reach.countries.filter((code) => LATAM.includes(code));
}
