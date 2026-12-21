import type { Company, Vendor } from './directory.ts';

export type Workplace = 'remote' | 'hybrid' | 'onsite';

export type Posting = {
  vendor: Vendor;
  board: string;
  company: string;
  id: string;
  title: string;
  team: string | undefined;
  url: string;
  places: string[];
  workplace: Workplace | undefined;
  published: string | undefined;
  text: string;
};

export const BOARDS: Record<Vendor, (slug: string) => string> = {
  greenhouse: (slug) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
  lever: (slug) => `https://api.lever.co/v0/postings/${slug}?mode=json`,
  ashby: (slug) => `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
};

type Details = Omit<Posting, 'vendor' | 'board' | 'company' | 'places'> & {
  places: (string | undefined)[];
};

type GreenhouseJob = {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string } | null;
  offices?: { name: string }[];
  departments?: { name: string }[];
  first_published?: string | null;
  updated_at?: string;
  content?: string;
};

type LeverJob = {
  id: string;
  text: string;
  hostedUrl: string;
  categories?: { location?: string; team?: string; allLocations?: string[] };
  country?: string | null;
  workplaceType?: string;
  createdAt?: number;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  additionalPlain?: string;
};

type AshbyAddress = { postalAddress?: { addressCountry?: string } };

type AshbyJob = {
  id: string;
  title: string;
  jobUrl: string;
  department?: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: AshbyAddress }[];
  address?: AshbyAddress;
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: string;
  publishedAt?: string;
  descriptionPlain?: string;
};

const READERS: Record<Vendor, (body: unknown) => Details[]> = {
  greenhouse: (body) =>
    ((body as { jobs?: GreenhouseJob[] }).jobs ?? []).map((job) => ({
      id: String(job.id),
      title: job.title,
      team: job.departments?.[0]?.name,
      url: job.absolute_url,
      places: [job.location?.name, ...(job.offices ?? []).map((office) => office.name)],
      workplace: undefined,
      published: job.first_published ?? job.updated_at,
      text: plain(decode(job.content ?? '')),
    })),
  lever: (body) =>
    (body as LeverJob[]).map((job) => ({
      id: job.id,
      title: job.text,
      team: job.categories?.team,
      url: job.hostedUrl,
      places: [
        ...(job.categories?.allLocations ?? [job.categories?.location]),
        countryName(job.country),
      ],
      workplace: workplace(job.workplaceType),
      published: job.createdAt === undefined ? undefined : new Date(job.createdAt).toISOString(),
      text: [
        job.descriptionPlain,
        ...(job.lists ?? []).map((list) => `${list.text}\n${plain(list.content)}`),
        job.additionalPlain,
      ]
        .filter(Boolean)
        .join('\n'),
    })),
  ashby: (body) =>
    ((body as { jobs?: AshbyJob[] }).jobs ?? [])
      .filter((job) => job.isListed !== false)
      .map((job) => ({
        id: job.id,
        title: job.title,
        team: job.department,
        url: job.jobUrl,
        places: [
          job.location,
          job.address?.postalAddress?.addressCountry,
          ...(job.secondaryLocations ?? []).flatMap((place) => [
            place.location,
            place.address?.postalAddress?.addressCountry,
          ]),
        ],
        workplace: workplace(job.workplaceType) ?? (job.isRemote ? 'remote' : undefined),
        published: job.publishedAt,
        text: job.descriptionPlain ?? '',
      })),
};

export function postings(company: Company, body: unknown): Posting[] {
  return READERS[company.vendor](body).map((details) => ({
    vendor: company.vendor,
    board: company.slug,
    company: company.name,
    ...details,
    places: [...new Set(details.places.flatMap((place) => place?.trim() || []))],
  }));
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  ndash: '\u2013',
  mdash: '\u2014',
  hellip: '\u2026',
  bull: '\u2022',
  middot: '\u00b7',
  iexcl: '\u00a1',
  iquest: '\u00bf',
};

const ACCENTS: Record<string, string> = {
  acute: '\u0301',
  grave: '\u0300',
  circ: '\u0302',
  tilde: '\u0303',
  uml: '\u0308',
  cedil: '\u0327',
  ring: '\u030a',
};

export function decode(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    const [, letter, accent] =
      /^([a-zA-Z])(acute|grave|circ|tilde|uml|cedil|ring)$/.exec(name) ?? [];
    if (letter && accent) return `${letter}${ACCENTS[accent]}`.normalize('NFC');
    if (!name.startsWith('#')) return ENTITIES[name] ?? entity;
    const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

export function plain(html: string) {
  return decode(
    html.replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''),
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ ?\n\s*/g, '\n')
    .trim();
}

function workplace(value: string | undefined): Workplace | undefined {
  const name = value?.toLowerCase().replace(/[^a-z]/g, '');
  return name === 'remote' || name === 'hybrid' || name === 'onsite' ? name : undefined;
}

const REGIONS = new Intl.DisplayNames(['en'], { type: 'region' });

function countryName(code: string | null | undefined) {
  return code && /^[A-Z]{2}$/.test(code) ? REGIONS.of(code) : undefined;
}
