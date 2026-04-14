# Gridlight Reaction

Gridlight Reaction is a production-minded, mobile-first browser game built for QR-code traffic. The flow is deliberately tight: tap to arm, wait through a randomized launch sequence, react on `GO`, then unlock mocked extended results with an email submission.

## Stack choice

- `Vite + vanilla TypeScript`: fast dev loop, tiny runtime, no framework tax for a single-screen interaction.
- Semantic HTML + plain CSS: native controls, strong mobile performance, and easy accessibility tuning.
- No runtime dependencies: the shipped client stays small and predictable.
- Cloudflare Pages Functions-compatible mock API: the frontend talks to real endpoints now, but the backend stays trivial and swappable.
- Playwright: validates the actual browser flow, including a mobile-emulated profile.

## Project shape

```text
index.html
src/
  app.ts
  main.ts
  styles.css
  api/types.ts
  mockApi/handlers.ts
  services/
  state/
  utils/
functions/api/
tests/e2e.spec.ts
```

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the app:

   ```bash
   npm run dev
   ```

3. Build the production bundle:

   ```bash
   npm run build
   ```

4. Install Playwright's browser once, then run the end-to-end suite:

   ```bash
   npx playwright install chromium
   npm run test:e2e
   ```

The Vite config serves `/api/lead` and `/api/results` in local development and preview mode, so the client always talks to endpoints rather than local stubs in UI code.

## GitHub-ready setup

- GitHub Actions CI is defined in `.github/workflows/ci.yml`.
- Editor and line-ending normalization are defined in `.editorconfig` and `.gitattributes`.
- A pull request template is included in `.github/pull_request_template.md`.
- `private: true` remains in `package.json` to prevent accidental npm publishing. It does not affect publishing the code to GitHub.
- The project is currently licensed under MIT in `LICENSE`.

## Deploy

### Cloudflare Pages

1. Create a Pages project connected to this repo.
2. Use:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Functions directory: `functions`
3. Deploy. The Pages Functions in `functions/api/` will serve the mock API routes.

For CLI deploys:

```bash
npm run build
npx wrangler pages deploy dist --project-name <your-project-name>
```

For a closer Cloudflare-style local check, you can also use:

```bash
npx wrangler pages dev dist
```

## Where to replace the mock services later

- Frontend API callers:
  - `src/services/leadCapture.ts`
  - `src/services/results.ts`
- Mock request handling:
  - `src/mockApi/handlers.ts`
  - `functions/api/lead.ts`
  - `functions/api/results.ts`
- Deterministic mock ranking logic:
  - `src/utils/scoring.ts`

This keeps the game UI and state machine isolated from backend implementation details.

## Notes on the current implementation

- Primary game input uses `pointerdown`, with keyboard-safe button fallback through native button semantics.
- Reaction timing is measured with `performance.now()`.
- Recent session history is stored in `sessionStorage`.
- Best score today and unlocked lead state are stored in `localStorage`.
- UTM parameters are parsed from the URL and included on attempt and lead payloads.
- Analytics hooks are exposed through `src/services/analytics.ts` and currently log in development.

## Future upgrade path

- HubSpot integration:
  - Replace `src/services/leadCapture.ts` and `functions/api/lead.ts` with a real submission path, then add consent copy and field mapping as needed.
- Real leaderboard:
  - Replace `src/services/results.ts` and `functions/api/results.ts` with a persistent ranking service or edge database query.
- Real percentile calculation:
  - Swap the deterministic formula in `src/utils/scoring.ts` for real cohort math backed by stored attempt history.
- Prize-entry workflow:
  - Extend the lead payload with campaign metadata, create a fulfillment record on submit, and surface actual confirmation state instead of the mocked flag.

## Publish to GitHub

1. Create a new empty GitHub repository.
2. Add it as the remote:

   ```bash
   git remote add origin <your-repo-url>
   ```

3. Push the local `main` branch:

   ```bash
   git push -u origin main
   ```
