export type Seen = {
  firstSeen: string;
  lastSeen: string;
  published: string | undefined;
  lastPublished: string | undefined;
  reposts: number;
};

const DAY = 86_400_000;
const KEPT_DAYS = 180;

export function track(
  history: Map<string, Seen>,
  day: string,
  jobs: Map<string, { published: string | undefined }>,
) {
  for (const [key, { published }] of jobs) {
    const seen = history.get(key);
    if (!seen) {
      history.set(key, {
        firstSeen: day,
        lastSeen: day,
        published,
        lastPublished: published,
        reposts: 0,
      });
      continue;
    }
    seen.lastSeen = day;
    if (!published) continue;
    if (seen.lastPublished && time(published) - time(seen.lastPublished) > DAY) seen.reposts++;
    seen.lastPublished = published;
    if (!seen.published || time(published) < time(seen.published)) seen.published = published;
  }
  for (const [key, seen] of history)
    if (time(day) - time(seen.lastSeen) > KEPT_DAYS * DAY) history.delete(key);
}

export function daysOpen(seen: Seen, day: string) {
  const since = Math.min(time(seen.firstSeen), time(seen.published ?? seen.firstSeen));
  return Math.floor((time(day) - since) / DAY);
}

function time(date: string) {
  return Date.parse(date);
}
