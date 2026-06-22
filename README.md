# Perturb Validator Dashboard

Next.js dashboard for analyzing Perturb validator Weights & Biases log output.

## Features

- Fetches validator console logs from the W&B **Logs tab** via GraphQL (`run.logLines`), not run Files
- Parses miner score lines into a local SQLite database file (`perturb-stores.db`) via [sql.js](https://sql.js.org/) (WebAssembly — no native Node compilation)
- Deduplicates raw logs aggressively
- Shows top-30 miner rankings and per-miner detail pages
- Polls for new logs every 60 seconds by default

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configuration

In the dashboard settings panel:

- **W&B run ID** — e.g. `hyreiq5` (uses `perturb-ai/perturb-validator` automatically)
- **Poll interval** — default 60 seconds
- **Fetch size** — incremental tail size, default 1024 lines

Override entity/project via env if needed:

```env
WANDB_ENTITY=perturb-ai
WANDB_PROJECT=perturb-validator
WANDB_API_KEY=your_key_here
```

On first sync for a run, up to 10,000 log lines are fetched. Later syncs fetch only the latest configured number of lines.

Log fetching uses the W&B GraphQL `logLines` field (same source as the Logs tab in the UI). It requests the latest N lines with `logLines(last: N)`. W&B stores up to 100,000 console log lines per run. Set `WANDB_API_KEY` in `.env.local`.

Debug endpoint: `GET /api/wandb-logs` returns run log metadata and a short preview (`?preview=10`).

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm test` — parser unit tests

## API

- `GET /api/settings`
- `POST /api/settings`
- `POST /api/sync`
- `GET /api/rankings`
- `GET /api/miner/[miner_uid]`
