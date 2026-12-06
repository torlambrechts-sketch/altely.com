# Betelos

Strategy planning and execution platform (MVP / demo). See `CLAUDE.md` and `docs/handover.md`.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run db:reset      # local SQLite file: migrate + seed product defaults and the demo org
npm run dev           # http://localhost:3000 → Northwind Group
```

## Turso

```bash
TURSO_DATABASE_URL=https://<db>.turso.io TURSO_AUTH_TOKEN=<token> npm run db:migrate
TURSO_DATABASE_URL=https://<db>.turso.io TURSO_AUTH_TOKEN=<token> npm run db:seed
```

## Checks

```bash
npm run check         # typecheck, lint, unit tests
npm run build && npm run test:e2e   # Playwright against a fresh e2e.db; screenshots in e2e/screenshots/
```
