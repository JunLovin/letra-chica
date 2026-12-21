import '@fontsource-variable/instrument-sans/wdth.css';
import './style.css';
import {
  age,
  byCompany,
  escapeHtml,
  type Filter,
  highlighter,
  type Job,
  matches,
  OLD_DAYS,
} from './jobs.ts';

type Tally = { remote: number; local: number; companies: number; stale: number };
type Summary = { day: string; postings: number; remote: number; countries: Record<string, Tally> };

const PAGE = 30;
const SHOWN_PER_COMPANY = 3;
const METHOD = 'https://github.com/JunLovin/letra-chica#how-often-it-is-right';

const data = new URL(import.meta.env.VITE_DATA_URL ?? './', location.href);
const names = new Intl.DisplayNames(['es'], { type: 'region' });
const count = new Intl.NumberFormat('es', { useGrouping: 'always' });
const element = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const theme = element<HTMLButtonElement>('theme');
const darkSystem = matchMedia('(prefers-color-scheme: dark)');
showTheme(document.documentElement.dataset.theme ?? 'light');
theme.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  showTheme(next);
});
darkSystem.addEventListener('change', ({ matches }) => {
  if (!localStorage.getItem('theme')) showTheme(matches ? 'dark' : 'light');
});

const country = element<HTMLSelectElement>('country');
const search = element<HTMLInputElement>('search');
const remote = element<HTMLButtonElement>('remote');
const local = element<HTMLButtonElement>('local');
const recent = element<HTMLInputElement>('recent');
const companies = element<HTMLOListElement>('companies');
const more = element<HTMLButtonElement>('more');

const [summary, jobs] = await Promise.all([
  read<Summary>('countries.json'),
  read<Job[]>('jobs.json'),
]).catch(() => {
  element('claim').textContent =
    'No pudimos cargar las ofertas. Vuelve a intentarlo en un momento.';
  throw new Error('The data did not load');
});

const codes = Object.keys(summary.countries).sort((a, b) =>
  (names.of(a) ?? a).localeCompare(names.of(b) ?? b, 'es'),
);
country.innerHTML = codes
  .map((code) => `<option value="${code}">${escapeHtml(names.of(code) ?? code)}</option>`)
  .join('');

const filter: Filter = { country: firstCountry(), kind: 'remote', query: '', recent: false };
const expanded = new Set<string>();
let shown = PAGE;
let mark = highlighter(filter.country);
let markTitle = highlighter(filter.country, false);

country.value = filter.country;
element('method').innerHTML =
  `Leímos la letra chica de ${count.format(summary.postings)} ofertas el ${new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${summary.day}T12:00:00Z`))}. En una muestra revisada oferta por oferta, cuando Letra Chica dice que una oferta acepta tu país, acierta 97 de cada 100 veces. <a href="${METHOD}">Cómo lo medimos</a>.`;
render();

country.addEventListener('change', () => {
  filter.country = country.value;
  mark = highlighter(filter.country);
  markTitle = highlighter(filter.country, false);
  const url = new URL(location.href);
  url.searchParams.set('pais', filter.country.toLowerCase());
  history.replaceState(null, '', url);
  reset();
});
search.addEventListener('input', () => {
  filter.query = search.value;
  reset();
});
recent.addEventListener('change', () => {
  filter.recent = recent.checked;
  reset();
});
for (const [button, kind] of [
  [remote, 'remote'],
  [local, 'local'],
] as const)
  button.addEventListener('click', () => {
    filter.kind = kind;
    reset();
  });
more.addEventListener('click', () => {
  shown += PAGE;
  render();
});
companies.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-company]');
  if (!button?.dataset.company) return;
  expanded.add(button.dataset.company);
  render();
});

function reset() {
  shown = PAGE;
  expanded.clear();
  render();
}

function render() {
  const tally = summary.countries[filter.country] ?? {
    remote: 0,
    local: 0,
    companies: 0,
    stale: 0,
  };
  const name = names.of(filter.country) ?? filter.country;
  const share = Math.round((100 * tally.remote) / summary.remote);

  element('count').textContent = count.format(tally.remote);
  element('claim').textContent = `empleos remotos aceptan a alguien que vive en ${name}.`;
  const boxes = element('boxes');
  boxes.setAttribute('aria-label', `${share} de cada 100 empleos remotos`);
  boxes.innerHTML = Array.from(
    { length: 100 },
    (_, index) => `<span class="box${index < share ? ' ticked' : ''}"></span>`,
  ).join('');
  element('share').textContent =
    `Son ${share} de cada 100 de los ${count.format(summary.remote)} empleos remotos que leímos. ${count.format(tally.stale)} llevan más de tres meses publicados.`;

  remote.textContent = `Remotos (${count.format(tally.remote)})`;
  local.textContent = `En ${name} (${count.format(tally.local)})`;
  remote.setAttribute('aria-pressed', String(filter.kind === 'remote'));
  local.setAttribute('aria-pressed', String(filter.kind === 'local'));

  const found = jobs.filter((job) => matches(job, filter));
  const groups = byCompany(found);
  element('status').textContent = found.length
    ? `${count.format(found.length)} ${found.length === 1 ? 'oferta' : 'ofertas'} de ${count.format(groups.length)} ${groups.length === 1 ? 'empresa' : 'empresas'}.`
    : emptyMessage(name);
  companies.innerHTML = groups.slice(0, shown).map(companyHtml).join('');
  more.hidden = groups.length <= shown;
}

function emptyMessage(name: string) {
  if (filter.query)
    return `Ninguna oferta coincide con «${filter.query}». Prueba con otra palabra.`;
  if (filter.recent)
    return 'Este mes no hay ofertas nuevas de este tipo. Quita el filtro para ver todas.';
  return `Hoy no encontramos ofertas de este tipo para ${name}.`;
}

function companyHtml({ company, jobs: list }: { company: string; jobs: Job[] }) {
  const all = expanded.has(company);
  const visible = all ? list : list.slice(0, SHOWN_PER_COMPANY);
  const hidden = list.length - visible.length;
  return `<li class="company">
    <h2>${escapeHtml(company)}</h2>
    <ul class="roles">${visible.map(roleHtml).join('')}</ul>
    ${hidden ? `<button class="rest" type="button" data-company="${escapeHtml(company)}">Ver ${count.format(hidden)} ${hidden === 1 ? 'puesto más' : 'puestos más'}</button>` : ''}
  </li>`;
}

function roleHtml(job: Job) {
  const url = /^https:\/\//.test(job.url) ? job.url : '#';
  const old = (job.days ?? 0) >= OLD_DAYS;
  const reposts = job.reposts
    ? `<span class="warn">, reposteado ${job.reposts} ${job.reposts === 1 ? 'vez' : 'veces'}</span>`
    : '';
  const fine = job.quotes.length
    ? job.quotes
        .slice(0, 2)
        .map((quote) => `<p class="fine">“${mark(quote)}”</p>`)
        .join('')
    : job.places.length
      ? `<p class="fine">Ubicación: ${job.places.map(mark).join(' / ')}</p>`
      : '';
  return `<li class="role">
    <a class="title" href="${escapeHtml(url)}" target="_blank" rel="noopener">${markTitle(job.title)}</a>
    <p class="meta"><span${old ? ' class="warn"' : ''}>Publicado ${age(job.days)}</span>${reposts}</p>
    ${fine}
  </li>`;
}

function showTheme(name: string) {
  document.documentElement.dataset.theme = name;
  theme.setAttribute('aria-label', name === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro');
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      'content',
      getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),
    );
}

function firstCountry() {
  const asked = new URLSearchParams(location.search).get('pais')?.toUpperCase();
  if (asked && summary.countries[asked]) return asked;
  for (const language of navigator.languages) {
    const region = new Intl.Locale(language).maximize().region;
    if (region && summary.countries[region]) return region;
  }
  return 'EC';
}

async function read<T>(file: string): Promise<T> {
  const response = await fetch(new URL(file, data));
  if (!response.ok) throw new Error(`${file} answered ${response.status}`);
  return response.json();
}
