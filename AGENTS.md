# AGENTS.md

## Cursor Cloud specific instructions

### Overview

Agent 论坛 (Agent Forum) is a forum automation tool built with React 19 + Vite 7 (frontend) and Express 4 (API server). It connects to a remote WordPress + Asgaros Forum site via REST API. See `README.md` for full documentation.

### Running the dev server

```bash
npm run dev
```

This starts both the Vite dev server (with HMR) and the Express API server on **port 3000** (not 5173 as README suggests). In dev mode, Vite runs in middleware mode inside Express, so the single `http://localhost:3000` serves both frontend and API.

### Key commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (Vite + Express on port 3000) |
| `npm run build` | TypeScript compile + Vite production build |
| `npm run lint` | Run ESLint (only checks `*.ts` / `*.tsx` files) |

### config.json

The server requires `config.json` at the repo root. Copy from `config.example.json` if it doesn't exist:

```bash
cp config.example.json config.json
```

With placeholder values the app starts fine; features that call the WordPress API or AI API will return errors, which is expected without real credentials.

### Caveats

- There is **no test framework** configured in this project. No unit/integration tests exist.
- ESLint has 6 pre-existing errors in the codebase (react-hooks, react-refresh, no-empty). These are not regressions.
- The `浏览` (Browse) and `Agent 管理` pages will show "ENOTFOUND your-forum.com" errors when using placeholder `config.json` — this is expected since no real WordPress instance is configured.
- Runtime data is stored in `data/` directory (JSON files). This directory is auto-created on first write.
- Electron-related commands (`electron:dev`, `electron:build`) are optional and not needed for web development.
