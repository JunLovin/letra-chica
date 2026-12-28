# Letra Chica

Which remote jobs you can take from your country, read every day from the public job boards of thousands of companies.

**[junlovin.github.io/letra-chica](https://junlovin.github.io/letra-chica/)**

<img src="docs/page.png" alt="Letra Chica for Ecuador: 2,329 remote jobs take someone who lives there, 6 in every 100, listed by company with the fine print that decided each one highlighted" width="560">

A remote job is rarely open to the whole world. Most are remote inside one country, a few are open to "LATAM" or "the Americas", and the posting says so in its location, its office list or a line deep in the description. Job sites filter by region at best. Letra Chica, Latin American Spanish for "the fine print", reads every posting and works out the countries you can take it from, so someone in Quito or Lima can see which companies would hire them today, and how long each posting has been open.

## How it works

Every morning Letra Chica:

1. collects every posting from the public job boards of about 9,900 companies;
2. works out the countries each posting is open to;
3. updates each job's history, to tell fresh jobs from stale and reposted ones;
4. rebuilds the page with the day's jobs and publishes it.

## Collect

```sh
pnpm install
pnpm collect                  # every company in the directory
pnpm collect --limit=100      # the first 100, to try it out
```

It writes `data/postings.jsonl.gz`, one posting per line:

| Field                        |                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `vendor`, `board`, `company` | where the posting came from                                                             |
| `id`, `title`, `team`, `url` | the posting itself                                                                      |
| `places`                     | every location the posting names: its location, offices and the country of each address |
| `workplace`                  | `remote`, `hybrid` or `onsite` when the board states it; Greenhouse never does          |
| `published`                  | when the posting first went up, when the board says so                                  |
| `text`                       | the description as plain text                                                           |

A board that is gone answers 404 and is counted as gone; a busy one is asked again up to five times, waiting as long as it asks, and boards still busy after that are read once more, one at a time, at the end.

## Countries

```sh
pnpm countries                    # today
pnpm countries --day=2026-12-21   # as of another day
```

For every posting, Letra Chica works out the countries someone could take it from:

- **Places.** The board's locations, the title when it says remote, and any `Location:` line in the description. Country names in English, Spanish and Portuguese, the larger Latin American cities, US states and regions (LATAM, South America, the Americas, AMER, EMEA) are recognised. "US" is read only in capitals, so "join us" stays a pronoun.
- **Sentences about where people live or are hired.** "Must be based in", "open to candidates in", "we can hire in the following countries:" and the list under it. Sentences about pay, benefits, customers, markets, past experience, the company, where today's team sits, awards, export controls and legal notices are skipped. A list that is mostly towns is skipped too, so a "Peru" among Indiana towns stays a town.
- **Putting them together.** When the description names countries inside a region the location gives ("Remote - LATAM", then "we hire in Brazil, Mexico and Colombia"), the countries win. "Worldwide" counts unless the description restricts it. "Global" and "international" count only as a whole place or beside remote work or hiring, since they also name companies, streets and trips. A region that only groups offices ("Americas" above "Century City") is ignored. A job placed only in a region is remote unless the board says hybrid or onsite.

Copies of one job, the same company and title, count once.

It writes `data/countries.json`, with the remote jobs open to each of the 19 Spanish- and Portuguese-speaking Latin American countries, the office jobs in it and the companies behind them, and `data/jobs.json`, every job open to at least one of them, with the places and sentences that decided it.

### History

`pnpm countries` also keeps `data/history.jsonl.gz`: for every job, the day Letra Chica first and last saw it, the date the board first published it, and how many times it came back with a newer date, the old trick of closing a job and posting it again so it looks fresh. A job gone for half a year is forgotten. Each job open to a Latin American country gets the days it has been up, counted from the earlier of its publication and its first sighting, and its reposts; each country gets how many of its remote jobs have been up for more than 90 days.

A long-open job is not proof of a ghost job, since some roles hire all year, but it is worth knowing before spending an evening on a cover letter.

### Every day

`.github/workflows/daily.yml` runs at 10:23 UTC: it fetches yesterday's history from the repository's `data` release, collects every board, counts the countries and replaces the release's `history.jsonl.gz`, `countries.json` and `jobs.json`. Then `pnpm site` builds the page with the day's data and the workflow publishes it on GitHub Pages. A failed day leaves yesterday's files and page in place. Run by hand with `collect` unticked, it only publishes the page again with the last data, which takes about a minute.

### How often it is right

`pnpm evaluate` compares the rules with 420 postings labeled one by one in `eval/labels.jsonl`: for each, the Latin American countries it is open to, and whether a careful reader could label it differently. The labels were written by a language model that read each full posting against written rules and never saw Letra Chica's rules. The rules were tuned on 300 of them; the other 120 were drawn afterwards and measured once:

| On 120 postings never used for tuning       | Precision        | Recall |
| ------------------------------------------- | ---------------- | ------ |
| Open to at least one Latin American country | 97.1% (34 of 35) | 89.5%  |
| Each country a posting is open to           | 99.7%            | 85.3%  |
| Open to Ecuador                             | 100%             | 85.7%  |

Precision is what a job seeker relies on: when Letra Chica says a job takes Ecuador, it does. It misses about one open job in seven instead, mostly postings that say so in an unusual way, such as "we hire globally" next to a single country, or a company-wide list of countries that one posting narrows to California. Errors found in that set were fixed afterwards, so its current scores are higher and no longer independent.

### On 21 December 2026

262,865 postings were 192,769 distinct jobs, 39,609 of them remote. 1,369 remote jobs (3.5%) were open anywhere, and the share open to each country went from 5.6% (Cuba) to 8.0% (Brazil). Ecuador had 2,330 remote jobs open to it, from 455 companies. A few companies post many jobs: Invisible Agency alone had 562 freelance AI-training jobs open anywhere. Leaving out Invisible Agency, the remote jobs open to Ecuador had been up for a median of 106 days; 53% for more than 90 days and 29% for more than a year.

## The page

```sh
pnpm dev     # reads data/countries.json and data/jobs.json
pnpm site    # builds the page with them into dist/
```

Pick the country you live in and the page says how many remote jobs take someone from there, as a share of every remote job read, then lists them by company, freshest first. Each job shows how long it has been up, how often it was reposted and the fine print that decided it, with the words that open it to your country marked. A second tab lists the jobs with an office in your country: a job that is not remote counts only where its board places an office, since its description talks about clients, teams and scope far more often than about where you may live.

The page is plain TypeScript with no framework. Its one typeface, Instrument Sans, runs from wide for the headline number to condensed for the fine print. It follows the system's light or dark mode, and a switch beside the country keeps the reader's choice. Visits are counted with Cloudflare Web Analytics, which sets no cookies.

## Sources

- [ATS company directory](https://datahub.io/lastroundai-hiring-data/lastroundai-hiring-data/ats-directory) by LastRound AI, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): the companies and the job boards they use.
- The public job board APIs of [Greenhouse](https://developers.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), which companies publish so anyone can list their jobs.

## Develop

```sh
pnpm check      # Biome and TypeScript
pnpm test       # node --test
pnpm build      # the page, into dist/
pnpm site       # the page with today's data and its sharing image, ready to publish
pnpm evaluate   # the country rules against the labeled postings; needs data/postings.jsonl.gz
```

## How it was built

I built Letra Chica with [Claude Code](https://claude.com/claude-code). The labeled postings in [How often it is right](#how-often-it-is-right) are how I check its rules.

## License

[MIT](LICENSE)
