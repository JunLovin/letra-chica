# Letra Chica

Which remote jobs you can take from your country, read every day from the public job boards of thousands of companies.

A remote job is rarely open to the whole world. Most are remote inside one country, a few are open to "LATAM" or "the Americas", and the posting says so in its location, its office list or a line deep in the description. Job sites filter by region at best. Letra Chica, Latin American Spanish for "the fine print", reads every posting and works out the countries you can take it from, so someone in Quito or Lima can see which companies would hire them today, and how long each posting has been open.

## Status

Phase 1 of 5: the collector, which reads every posting into one file.

1. Collect the postings.
2. Work out the countries each posting is open to.
3. Keep a daily history, to tell fresh postings from stale ones.
4. The map: pick your country, see who hires from it.
5. Launch.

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

## Sources

- [ATS company directory](https://datahub.io/lastroundai-hiring-data/lastroundai-hiring-data/ats-directory) by LastRound AI, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): the companies and the job boards they use.
- The public job board APIs of [Greenhouse](https://developers.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), which companies publish so anyone can list their jobs.

## Develop

```sh
pnpm check    # Biome and TypeScript
pnpm test     # node --test
```

## License

[MIT](LICENSE)
