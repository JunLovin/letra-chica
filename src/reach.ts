import type { Posting } from './boards.ts';
import { countriesIn, ELSEWHERE, normal, placesIn } from './places.ts';

export type Reach = {
  remote: boolean;
  anywhere: boolean;
  countries: string[];
  offices: string[];
  places: string[];
  quotes: string[];
};

const REMOTE =
  /\b(remote(ly)?|remoto|remota|teletrabajo|work from home|wfh|home[ -]based|distributed|anywhere|worldwide|world ?wide)\b/;
const ANYWHERE =
  /\b(worldwide|world ?wide|regardless of (your )?location|cualquier (lugar|pais|parte)|qualquer (lugar|pais)|(anywhere|any (country|location|time ?zone))(?! (in|within|across|from|between) (?!(the )?(whole |entire )?(world|globe)\b)))\b/;
const GLOBAL = /\b(global|international)(ly)?\b/;
const GLOBAL_WORK =
  /\b(remote(ly)?|distributed|home[ -]based)\W+((global|international)ly|(global|international)(?! \w))\b|\b(global|international)(ly)?\W+(remote|distributed|home[ -]based|based)\b|\b(hir(e|es|ing)|recruit\w*) (\w+ ){0,3}(globally|internationally|global basis)\b/;
const VAGUE =
  /\b(remote(ly)?|remoto|remota|teletrabajo|hybrid|hibrido|on-?site|presencial|in[ -]office|office|distributed|flexible|home|based|work from home|wfh|anywhere|worldwide|world ?wide|global(ly)?|international|multiple|various|locations?|any|full[ -]time|part[ -]time|contract|tbd|first|friendly|preferred|only|or|and|n\/a)\b/g;
const INTENT =
  /\b(based|located|resid\w*|(live|lives|living) (in|within|anywhere)|work(ing)? (from|remotely)|remote(ly)? ((position|role|job|opportunity|work) )?(available )?(from|in|within|across|throughout|anywhere)|open to|available (to|in|from)|hires?|hiring|employ|employing|recruit\w*|eligib\w*|authori[sz]ed to work|work authori[sz]ation|authori[sz]ation to work|right to work|work permit|citizens?|citizenship|permanent resident|(candidates|applicants|anyone) (from|in|across|within|located|based)|the following (countries|locations|states|regions)|radicad\w*|ubicad\w*|con base en|basad\w* en|desde cualquier|trabajo remoto|morar|baseado|localizad\w*)\b/;
const NOISE =
  /\b(salary|salaries|pay|paid|compensation|wages?|bonus|equity|benefits?|401 ?k|insurance|medical|dental|pto|stipend|ote|privacy|personal (data|information)|gdpr|ccpa|data protection|cookies?|licen[cs]e|e-verify|equal (employment )?opportunity|discriminat\w*|accommodations?|clients?|customers?|users?|members?|patients?|partners?|investors?|headquarter\w*|hq|ranges?|export|sanction\w*|embargo\w*|ofac|itar|(were|we are) an? (\w+ ){0,3}(team|company|startup|firm|agency|business|organi[sz]ation)|team (is |are )?(located|based|distributed|spread)|team of|ranked|awards?|fastest[ -]growing|best places to work|experience|markets?|coverage|is an? ([\w-]+ ){0,4}(company|startup|studio|firm|agency|business|platform|organi[sz]ation|provider))\b/;
const MONEY = /[$€£]\s?\d|\d\s?(usd|eur|gbp)\b/i;
const LOCATION_LINE =
  /^\s*(?:locations?|ubicacion|localizacao|location requirements?|where|states|eligible (?:countries|locations)|hiring (?:in|countries|locations))\s*:\s*(.*)$/;
const PLACE_LIKE = /^[A-Z][\p{L}.'-]*( [A-Z][\p{L}.'-]*){0,2}$/u;

export function reach(posting: Pick<Posting, 'title' | 'places' | 'workplace' | 'text'>): Reach {
  const lines = posting.text.split('\n');
  const places = new Set<string>();
  const offices = new Set<string>();
  const quotes = new Set<string>();
  const fromPlaces = new Set<string>();
  const regionsInPlaces = new Set<string>();
  let namedPlaces = 0;
  const fromText = new Set<string>();
  let anywherePlaces = false;
  let anywhereText = false;

  const read = [...posting.places, ...locationLines(lines)].map((place) => ({
    place,
    plain: normal(place),
    ...placesIn(place),
  }));
  const somewhereNamed = read.some(({ named }) => named.length);
  for (const { place, plain, named, wider: region } of read) {
    const grouping =
      somewhereNamed && !named.length && region.includes('US') && !REMOTE.test(plain);
    const wider = grouping ? [] : region;
    for (const code of wider) regionsInPlaces.add(code);
    namedPlaces += named.length;
    for (const code of named) if (code !== ELSEWHERE) offices.add(code);
    if (named.length + wider.length) for (const code of [...named, ...wider]) fromPlaces.add(code);
    else if (grouping && region.length) continue;
    else if (opensAnywhere(plain) || (isVague(plain) && GLOBAL.test(plain))) anywherePlaces = true;
    else if (!isVague(plain)) fromPlaces.add(ELSEWHERE);
    else continue;
    places.add(place);
  }
  const titled = placesIn(posting.title);
  if (
    titled.named.length + titled.wider.length &&
    (REMOTE.test(normal(posting.title)) || !fromPlaces.size)
  ) {
    for (const code of titled.wider) regionsInPlaces.add(code);
    namedPlaces += titled.named.length;
    for (const code of [...titled.named, ...titled.wider]) fromPlaces.add(code);
  }
  for (const sentence of statements(lines)) {
    const found = countriesIn(sentence);
    if (found.length) for (const code of found) fromText.add(code);
    else if (opensAnywhere(normal(sentence))) anywhereText = true;
    else continue;
    quotes.add(sentence.trim());
  }

  const narrower =
    [...fromText].some((code) => regionsInPlaces.has(code)) &&
    [...fromText].every((code) => fromPlaces.has(code));
  const countries = narrower || !fromPlaces.size ? fromText : new Set([...fromPlaces, ...fromText]);
  const regional = regionsInPlaces.size > 0 && namedPlaces === 0;
  const remote =
    posting.workplace === 'remote' ||
    (posting.workplace === undefined &&
      (regional || [posting.title, ...posting.places].some((place) => REMOTE.test(normal(place)))));
  const anywhere = anywherePlaces ? !fromText.size : anywhereText && !countries.size;
  return {
    remote: remote || anywhere,
    anywhere,
    countries: [...countries].sort(),
    offices: [...offices].sort(),
    places: [...places].slice(0, 4),
    quotes: [...quotes].map((quote) => quote.slice(0, 280)).slice(0, 3),
  };
}

function opensAnywhere(plain: string) {
  return ANYWHERE.test(plain) || GLOBAL_WORK.test(plain);
}

function isVague(plain: string) {
  return !/[a-z]{2}/.test(plain.replace(VAGUE, ''));
}

function locationLines(lines: string[]) {
  return lines.flatMap((line, index) => {
    const [, rest = ''] = LOCATION_LINE.exec(normal(line)) ?? [];
    if (!LOCATION_LINE.test(normal(line))) return [];
    return rest.trim() ? [line.slice(line.indexOf(':') + 1).trim()] : following(lines, index);
  });
}

function statements(lines: string[]) {
  return lines.flatMap((line, index) =>
    line
      .split(/(?<=[.!?])\s+(?=[A-Z¿¡])/)
      .filter((sentence) => {
        const plain = normal(sentence);
        return INTENT.test(plain) && !NOISE.test(plain);
      })
      .map((sentence) =>
        sentence.trim().endsWith(':') ? [sentence, ...following(lines, index)].join(' ') : sentence,
      )
      .filter((statement) => !MONEY.test(statement) && !localAreas(statement)),
  );
}

function following(lines: string[], index: number) {
  const list: string[] = [];
  for (const line of lines.slice(index + 1, index + 41)) {
    if (line.trim().length > 80) break;
    list.push(line.trim());
  }
  return list;
}

function localAreas(statement: string) {
  const areas = statement
    .split(/,|;|\bor\b|\band\b/)
    .map((item) => item.trim().replace(/\.$/, ''))
    .filter((item) => PLACE_LIKE.test(item));
  const named = areas.filter((area) => countriesIn(area).length).length;
  return areas.length >= 4 && named * 2 < areas.length;
}
