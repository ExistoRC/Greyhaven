# Greyhaven Social Simulation

Copyright © 2026 Manflux万象漫流. Licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE).

This directory in the source release is a standalone database and simulation toolkit. Copy the whole directory to use it independently with Node.js 24. It requires no game, npm installation, network service, API key or player saves.

```sh
node --test core.test.mjs
```

`residents.json` contains the social state of 200 fictional residents at initialization and 397 directed contacts. IDs are integers assigned in source order starting at 1. Keep row order when rebuilding links. Job and literacy are occupational and literacy categories in Chinese. Home and site are location codes 0–3, org is group 0–5, tier is 0–2, nature contains five scores of 0–100, and type is 1–32. Seed is a deterministic neighbour selector. The dataset excludes names, biographies, voices, lore, supernatural rules and play history.

```js
import {socialDatabase} from './database.mjs'
const db = socialDatabase()
try {
  console.table(db.prepare('SELECT org, count(*) AS size FROM resident GROUP BY org').all())
} finally {
  db.close()
}
```

- `database.mjs` creates an in-memory SQLite database with a resident table and a contact table ordered by priority per source.
- `relationships.mjs` contains the game's contact generation and two-hop intermediary search. Use `linkResidents(rows, p => p.seed)` to regenerate this dataset's graph.
- `affect.mjs` implements six emotion axes and scores eligible actions. `daily.mjs` implements daily schedules and resource calculations for its own household input format. It is independent of the contact database.
- `ward-calendar.json` holds 1,684 anonymous three-day schedules, grouped into 393 households in three districts. Each row contains a district index, household index, sector and three days. Each day contains wake and sleep minutes, half-open work intervals and meal pairs (minute and serving type). Meal types 0–8 represent home, shift, packed, extra, combined, soup, ship, missed and school. Type 7 contributes no serving.
- `ward-time.mjs` aggregates the calendar in ten-minute intervals, routes on a supplied eight-direction grid and interpolates a public journey by elapsed time. It accepts physical map data from the host game. These schedules support population counts independently of the contact database.
- `memory.mjs` is the standalone release adapter for indexing and reading witnessed records.
- `core.test.mjs` verifies directed links, SQLite queries and the separation of action eligibility from emotional preference.

