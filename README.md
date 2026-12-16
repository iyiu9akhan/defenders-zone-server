# Defenders Zone Server

Standalone Express 5 + TypeScript backend for Defenders Zone, backed by MongoDB Atlas (`DefenderZoneDB`) and ready for zero-config deployment on Vercel.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from `.env.example` and fill in your values:
   ```bash
   cp .env.example .env
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
   The server runs at `http://localhost:5000`.

## Environment Variables

- `PORT` — Local server port (defaults to `5000`).
- `DB_USER` — MongoDB Atlas database username.
- `DB_PASS` — MongoDB Atlas database password.
- `CORS_ORIGIN` — Comma-separated list of allowed frontend origins (e.g. `http://localhost:3000,https://defenderszone.com`). Never `*`. Because the browser sends `POST /orders` directly from the client, `CORS_ORIGIN` must include both `http://localhost:3000` (for local dev) and the production site URL.

## Seeding Products

Run `npm run seed` to upsert products from `src/data/products.ts` into the `products` collection by `slug`.

## Deploying to Vercel

Vercel's Express support automatically detects `src/app.ts` (`export default app`) with zero `vercel.json` configuration required.

1. Push `defenders-zone-server` to its own Git repository and import it into Vercel.
2. Add `DB_USER`, `DB_PASS`, and `CORS_ORIGIN` in the Vercel project's **Environment Variables** settings.
3. Deploy.
