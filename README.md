# Wani

A weekly finance-logging app for two: income, expenses, savings, investments, net worth, goals. Built to build the habit of logging by hand each weekend.

## Layout

```
docs/          design_system.md, page specs, artifacts/
logos/         master logo files (single source; the frontend loads from here)
backend/       Python (FastAPI + Polars), managed with uv
  app/api/       one router per page
  app/services/  calculations: totals, budget, avg cost, FX
  app/storage/   CSV + JSON read/write (safe temp-file writes)
  app/models/    record shapes and validation
  app/fx/        Bank of Canada rate fetch + cache
  tests/
frontend/      React + TypeScript + Vite
  src/app/        shell: sidebar, routing, Log/Analyze tabs
  src/pages/      summary, income, expenses, savings, investments, settings (each has log/ and analyze/)
  src/components/ shared UI
  src/charts/     ECharts theme + chart wrappers
  src/styles/     tokens.css from design_system.md, fonts
  src/api/        typed calls to the backend
  src/lib/        money, dates, currency formatting
  public/
sample-data/   fake CSVs for building and testing
scripts/       launcher, backup helper
```

## Your data stays outside the repo

Real data (CSVs and `settings.json`) lives in a folder such as `~/Wani Data/`, and the app reads that path from settings. This keeps your finances out of git, and a backup is a copy of that one folder. The repo only holds `sample-data/` with fake numbers.

## Status

Scaffolded: backend (FastAPI + Polars, uv) with a /api/health route and test; frontend (React + TS + Vite + Tailwind v4, Motion, Lucide, ECharts, React Router) with a placeholder page. No features yet.

## Run

```
cd backend && uv run uvicorn app.main:app --reload   # API on :8000
cd frontend && npm run dev                          # UI on :5173, proxies /api
```
