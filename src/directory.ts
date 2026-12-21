export const DIRECTORY =
  'https://datahub.io/lastroundai-hiring-data/lastroundai-hiring-data/_r/-/ats-directory/lastroundai-ats-company-directory-2026-08.csv';

export const VENDORS = ['greenhouse', 'lever', 'ashby'] as const;
export type Vendor = (typeof VENDORS)[number];
export type Company = { vendor: Vendor; slug: string; name: string };

export function companies(csv: string): Company[] {
  const [header = [], ...rows] = parseCsv(csv);
  const [vendor, slug, name] = ['ats_vendor', 'board_slug', 'company_name'].map((column) =>
    header.indexOf(column),
  );
  return rows.flatMap((row) => {
    const company = { vendor: row[vendor], slug: row[slug], name: row[name] };
    return isVendor(company.vendor) && company.slug
      ? [{ vendor: company.vendor, slug: company.slug, name: company.name || company.slug }]
      : [];
  });
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

function isVendor(value: string | undefined): value is Vendor {
  return VENDORS.some((vendor) => vendor === value);
}
