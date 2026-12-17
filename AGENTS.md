# Repository Guidelines

## Project structure

ECOBIN has two independent npm packages, each with its own lockfile.

- `frontend/src/app/` contains the Next.js App Router pages, layouts, and global styles. The home page is `page.tsx`.
- `frontend/src/components/ui/` holds shared UI components such as `button.tsx`. Put reusable helpers in `frontend/src/lib/` and static assets in `frontend/public/`.
- `backend/src/app.ts` configures Express routes and middleware. `backend/src/server.ts` starts the HTTP listener.
- `docs/RoadMap/Smart-Waste-Roadmap.md` describes planned features.

## Development commands

Run `npm ci` inside each package to install its locked dependencies. Use these commands in either package.

- `npm run dev` starts Next.js on port 3000 or Express on port 5000.
- `npm run lint` runs ESLint in the frontend or Biome in the backend. Run `npm run typecheck` for TypeScript diagnostics.
- `npm run build` creates a production build. Run `npm start` afterward to serve it locally.

## Coding style and naming

Use TypeScript and two-space indentation. Use PascalCase for React components, lowercase filenames for UI modules, and the App Router filenames `page.tsx` and `layout.tsx` for routes and layouts. Use the configured import aliases, such as `@/lib/utils`. Before editing frontend code, follow `frontend/AGENTS.md` and consult the relevant installed guide in `frontend/node_modules/next/dist/docs/`.

## Testing

For the health smoke test, start both apps and open `http://localhost:3000`. Confirm “API online,” stop the backend, and refresh to check the unavailable message. Neither package currently defines an automated test suite or coverage threshold.

## Commits and pull requests

After finishing each module, run the relevant checks and commit all module changes together from the root repository. Push the commit to GitHub and report its short hash and subject.

Use a concise imperative subject that names the change, such as `Add waste collection form`. In the pull request, describe the affected behavior and how you verified it. Link a related issue when available and include a screenshot for visible UI changes.
