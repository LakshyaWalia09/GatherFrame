# Contributing to GatherFrame

Contributions are welcome! Please keep changes focused, well-tested, and aligned with the project's minimal-dependency setup.

## Local Setup

1. Copy `.env.example` to `.env` and set `DATA_ENCRYPTION_KEY`.
2. Build the frontend:
   ```sh
   npm ci --prefix frontend
   npm run build --prefix frontend
   ```
3. Run backend tests:
   ```sh
   node --test mern/crypto.test.mjs mern/face-review.test.mjs mern/config.test.mjs mern/theme.test.mjs mern/qr.test.mjs mern/shared-themes.test.mjs
   ```
4. Start the stack:
   ```sh
   docker compose up -d --build
   ```

## Guidelines

- Keep `frontend/build.mjs` outputting a single `web/react-app.js` bundle so Docker deployments stay simple.
- Rebuild and commit updated `web/react-app.js` only if your workflow expects prebuilt assets; always run `npm run build --prefix frontend` before testing.
- Never commit `.env`, `DATA_ENCRYPTION_KEY`, backups, or real event photos.
- Add unit tests in `mern/*.test.mjs` for new backend logic and verify Python changes compile cleanly.
