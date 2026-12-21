import { setTimeout as sleep } from 'node:timers/promises';
import { BOARDS, type Posting, postings } from './boards.ts';
import type { Company } from './directory.ts';

const ATTEMPTS = 6;
const FIRST_RETRY = 500;
const HEADERS = { 'user-agent': 'letra-chica (job market research)' };

export async function collect(
  companies: Company[],
  found: (postings: Posting[]) => void,
  { boards = BOARDS, concurrency = 8 } = {},
) {
  const missing: Company[] = [];
  const failed: { company: Company; error: string }[] = [];
  const queue = companies.values();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (const company of queue) {
        try {
          const response = await fetchPatiently(boards[company.vendor](company.slug));
          if (response.status === 404) {
            await response.body?.cancel();
            missing.push(company);
          } else if (!response.ok) {
            await response.body?.cancel();
            throw new Error(`answered ${response.status}`);
          } else found(postings(company, await response.json()));
        } catch (error) {
          failed.push({ company, error: error instanceof Error ? error.message : String(error) });
        }
      }
    }),
  );
  return { missing, failed };
}

export async function fetchPatiently(url: string) {
  for (let attempt = 1; ; attempt++) {
    const last = attempt === ATTEMPTS;
    let wait = FIRST_RETRY * 2 ** (attempt - 1);
    try {
      const response = await fetch(url, { headers: HEADERS });
      if (last || (response.status !== 429 && response.status < 500)) return response;
      await response.body?.cancel();
      const asked = Number(response.headers.get('retry-after') ?? Number.NaN);
      if (asked >= 0) wait = Math.min(asked, 60) * 1000;
    } catch (error) {
      if (last) throw error;
    }
    await sleep(wait);
  }
}
