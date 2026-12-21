export type Job = {
  company: string;
  title: string;
  team: string | undefined;
  url: string;
  days: number | undefined;
  reposts: number;
  remote: boolean;
  anywhere: boolean;
  countries: string[];
  offices: string[];
  places: string[];
  quotes: string[];
};

export type Kind = 'remote' | 'local';

export type Filter = { country: string; kind: Kind; query: string; recent: boolean };

export const RECENT_DAYS = 30;
export const OLD_DAYS = 365;

export function normal(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function openTo(job: Job, country: string) {
  return job.anywhere || job.countries.includes(country);
}

export function matches(job: Job, { country, kind, query, recent }: Filter) {
  const fits =
    kind === 'remote'
      ? job.remote && openTo(job, country)
      : !job.remote && job.offices.includes(country);
  if (!fits) return false;
  if (recent && (job.days ?? Infinity) > RECENT_DAYS) return false;
  const haystack = normal(`${job.title} ${job.company} ${job.team ?? ''}`);
  return normal(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export function byCompany(jobs: Job[]) {
  const companies = new Map<string, Job[]>();
  for (const job of jobs) {
    const list = companies.get(job.company) ?? [];
    list.push(job);
    companies.set(job.company, list);
  }
  const freshest = (list: Job[]) => Math.min(...list.map((job) => job.days ?? Infinity));
  return [...companies]
    .map(([company, list]) => ({
      company,
      jobs: list.sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity)),
    }))
    .sort(
      (a, b) => freshest(a.jobs) - freshest(b.jobs) || a.company.localeCompare(b.company, 'es'),
    );
}

const RELATIVE = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

export function age(days: number | undefined) {
  if (days === undefined) return 'sin fecha';
  if (days < RECENT_DAYS) return RELATIVE.format(-days, 'day');
  if (days < OLD_DAYS) return RELATIVE.format(-Math.floor(days / 30), 'month');
  return RELATIVE.format(-Math.floor(days / OLD_DAYS), 'year');
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

const REGION_WORDS = [
  'latam',
  'lat am',
  'latin america',
  'latin american',
  'america latina',
  'latinoamerica',
  'south america',
  'sudamerica',
  'central america',
  'centroamerica',
  'americas',
  'amer',
];

const ANYWHERE_WORDS = [
  'anywhere',
  'worldwide',
  'world wide',
  'globally',
  'global',
  'international',
  'internationally',
  'any country',
  'cualquier lugar',
  'cualquier pais',
];

export function highlighter(country: string, anywhere = true) {
  const names = ['es', 'en', 'pt'].flatMap(
    (language) => new Intl.DisplayNames([language], { type: 'region' }).of(country) ?? [],
  );
  const open = anywhere ? [...REGION_WORDS, ...ANYWHERE_WORDS] : REGION_WORDS;
  const words = [...new Set([...names.map(normal), ...open])].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(?<![\\p{L}])(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`,
    'gu',
  );
  return (text: string) => {
    const plain = normal(text);
    if (plain.length !== text.length) return escapeHtml(text);
    let html = '';
    let from = 0;
    for (const match of plain.matchAll(pattern)) {
      const at = match.index;
      const end = at + match[0].length;
      html += `${escapeHtml(text.slice(from, at))}<mark>${escapeHtml(text.slice(at, end))}</mark>`;
      from = end;
    }
    return html + escapeHtml(text.slice(from));
  };
}
