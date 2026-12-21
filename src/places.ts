export const LATAM = [
  'AR',
  'BO',
  'BR',
  'CL',
  'CO',
  'CR',
  'CU',
  'DO',
  'EC',
  'SV',
  'GT',
  'HN',
  'MX',
  'NI',
  'PA',
  'PY',
  'PE',
  'UY',
  'VE',
];

export const ELSEWHERE = 'ZZ';

const NORTH_AMERICA = ['US', 'CA'];

const REGIONS: [string[], string[]][] = [
  [
    [
      'latam',
      'lat am',
      'latin america',
      'latin american',
      'latinoamerica',
      'latinoamericano',
      'america latina',
      'hispanoamerica',
    ],
    LATAM,
  ],
  [
    ['south america', 'sudamerica', 'suramerica', 'america del sur', 'america do sul'],
    ['AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'PY', 'PE', 'UY', 'VE'],
  ],
  [
    ['central america', 'centroamerica', 'america central'],
    ['CR', 'SV', 'GT', 'HN', 'NI', 'PA'],
  ],
  [
    ['americas', 'the americas', 'amer', 'western hemisphere', 'north and south america'],
    [...LATAM, ...NORTH_AMERICA],
  ],
  [['north america', 'norteamerica', 'america del norte'], NORTH_AMERICA],
  [
    [
      'europe',
      'european union',
      'european economic area',
      'asia',
      'asia pacific',
      'middle east',
      'africa',
      'oceania',
      'nordics',
      'benelux',
      'scandinavia',
      'balkans',
    ],
    [ELSEWHERE],
  ],
];

const CITIES: Record<string, string[]> = {
  MX: ['mexico city', 'ciudad de mexico', 'guadalajara', 'monterrey', 'puebla', 'queretaro'],
  CO: ['bogota', 'medellin', 'cali', 'barranquilla', 'bucaramanga'],
  BR: [
    'sao paulo',
    'rio de janeiro',
    'belo horizonte',
    'brasilia',
    'curitiba',
    'porto alegre',
    'recife',
    'florianopolis',
    'campinas',
  ],
  AR: ['buenos aires', 'rosario', 'mendoza'],
  CL: ['santiago', 'valparaiso'],
  PE: ['lima', 'arequipa'],
  EC: ['quito', 'guayaquil'],
  UY: ['montevideo'],
  PY: ['asuncion'],
  BO: ['cochabamba'],
  VE: ['caracas'],
  SV: ['san salvador'],
  HN: ['tegucigalpa', 'san pedro sula'],
  NI: ['managua'],
  DO: ['santo domingo', 'republica dominicana'],
  CU: ['havana', 'la habana'],
  US: [
    'united states of america',
    'alabama',
    'alaska',
    'arizona',
    'arkansas',
    'california',
    'colorado',
    'connecticut',
    'delaware',
    'florida',
    'hawaii',
    'idaho',
    'illinois',
    'indiana',
    'iowa',
    'kansas',
    'kentucky',
    'louisiana',
    'maine',
    'maryland',
    'massachusetts',
    'michigan',
    'minnesota',
    'mississippi',
    'missouri',
    'montana',
    'nebraska',
    'nevada',
    'new hampshire',
    'new jersey',
    'new mexico',
    'new york',
    'north carolina',
    'north dakota',
    'ohio',
    'oklahoma',
    'oregon',
    'pennsylvania',
    'rhode island',
    'south carolina',
    'south dakota',
    'tennessee',
    'texas',
    'utah',
    'vermont',
    'virginia',
    'washington',
    'west virginia',
    'wisconsin',
    'wyoming',
    'district of columbia',
  ],
  GB: ['great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
  NL: ['holland'],
  CZ: ['czech republic'],
  TR: ['turkey'],
  KR: ['south korea', 'korea'],
  RU: ['russia'],
  VN: ['vietnam'],
  CI: ['ivory coast'],
  HK: ['hong kong'],
  XK: ['kosovo'],
};

const STATE_CODES = new Set(
  'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(
    ' ',
  ),
);

const CODES: Record<string, string> = {
  US: 'US',
  USA: 'US',
  'U.S.': 'US',
  'U.S.A.': 'US',
  UK: 'GB',
  'U.K.': 'GB',
  UAE: 'AE',
  EU: ELSEWHERE,
  EEA: ELSEWHERE,
  EMEA: ELSEWHERE,
  APAC: ELSEWHERE,
  DACH: ELSEWHERE,
  MENA: ELSEWHERE,
  CDMX: 'MX',
};

const AMBIGUOUS = new Set(['georgia', 'chad', 'jersey', 'guernsey', 'niger', 'jordan']);

export function normal(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\u2019']s\b/g, '')
    .replace(/[\u2019']/g, '')
    .toLowerCase();
}

function key(name: string) {
  return normal(name)
    .replace(/[\s-]+/g, ' ')
    .trim();
}

function placeNames() {
  const names = new Map<string, string[]>();
  const add = (name: string, codes: string[]) => {
    const found = key(name);
    if (found && !AMBIGUOUS.has(found) && !names.has(found)) names.set(found, codes);
  };
  for (const [words, codes] of REGIONS) for (const word of words) add(word, codes);
  for (const [code, cities] of Object.entries(CITIES)) for (const city of cities) add(city, [code]);
  const languages = ['en', 'es', 'pt'].map(
    (language) => new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }),
  );
  for (const first of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    for (const second of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const code = `${first}${second}`;
      if (['EU', 'EZ', 'UN', 'QO', 'ZZ'].includes(code) || code.startsWith('X')) continue;
      if (new Intl.Locale(`und-${code}`).region !== code) continue;
      for (const language of languages) {
        const name = language.of(code);
        if (!name) continue;
        add(name, [code]);
        add(name.replace(/ & /g, ' and '), [code]);
        add(name.replace(/\s*\(.*\)$/, ''), [code]);
      }
    }
  return names;
}

const NAMES = placeNames();

const NAME_PATTERN = new RegExp(
  `(?<![a-z])(${[...NAMES.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+'))
    .join('|')})(?![a-z])`,
  'g',
);

const CODE_PATTERN = new RegExp(
  `(?<![A-Za-z.])(?<!(?:ABOUT|JOIN|CONTACT|WITH|FOR|TO|OF|AT|BY|LET|TELL|HELP) )(${Object.keys(
    CODES,
  )
    .sort((a, b) => b.length - a.length)
    .map((code) => code.replace(/\./g, '\\.'))
    .join('|')})(?![A-Za-z$])`,
  'g',
);

const REGION_NAMES = new Set(REGIONS.flatMap(([words]) => words.map(key)));

const LOOSE =
  /\b(including|such as|especially|preferen\w*|preferabl\w*|ideally|e\.?g|particularly|mainly|primarily)\b/;

export function placesIn(text: string) {
  const plain = normal(text);
  const named = new Set<string>();
  const regions: string[][] = [];
  for (const [name = ''] of plain.matchAll(NAME_PATTERN)) {
    const codes = NAMES.get(key(name)) ?? [];
    if (REGION_NAMES.has(key(name))) regions.push(codes);
    else for (const code of codes) named.add(code);
  }
  for (const [, code = ''] of text.matchAll(CODE_PATTERN)) named.add(CODES[code] ?? ELSEWHERE);
  for (const [, state = ''] of text.matchAll(/,\s*([A-Z]{2})\b(?![.$])/g))
    if (STATE_CODES.has(state)) named.add('US');
  const wider = LOOSE.test(plain)
    ? regions
    : regions.filter((codes) => !codes.some((code) => named.has(code)));
  return { named: [...named], wider: [...new Set(wider.flat())] };
}

export function countriesIn(text: string) {
  const { named, wider } = placesIn(text);
  return [...new Set([...named, ...wider])];
}
