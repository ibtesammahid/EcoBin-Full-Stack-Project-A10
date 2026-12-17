# ECOBIN agent notes

## Packages and entrypoints

- `frontend/` and `backend/` are separate npm packages with their own lockfiles; install and run commands from the relevant package directory. There are no root-level npm scripts.
- Frontend is Next.js App Router (`frontend/src/app/`); backend is Express (`backend/src/app.ts`, started by `backend/src/server.ts`). Backend startup requires a reachable MongoDB configured by `MONGODB_URI` and creates its indexes before listening.
- Before changing frontend code, follow `frontend/AGENTS.md`; this installed Next.js version has agent-specific guidance and may regenerate that file. Consult the relevant installed docs under `frontend/node_modules/next/dist/docs/` before using Next APIs.

## Commands and test prerequisites

Run in the package directory (`frontend/` or `backend/`):

- `npm ci` installs that package's locked dependencies.
- `npm run dev`, `npm run lint`, `npm run typecheck`, and `npm run build` are available in both packages. Frontend `typecheck` first runs `next typegen` to generate route types.
- Backend: `npm test` runs `backend/test/*.test.mjs`; it does not require a live database.
- Frontend: `npm run test:auth` requires `AUTH_TEST_MONGODB_URI` to point to a disposable MongoDB replica set; the test creates and drops its own database. See `frontend/README.md` for frontend auth environment setup.
