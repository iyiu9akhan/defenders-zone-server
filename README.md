# Defenders Zone Server

Standalone Express + TypeScript backend for Defenders Zone, backed by MongoDB Atlas and ready for zero-config deployment on Vercel.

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
- `MONGODB_URI` — MongoDB Atlas connection string.
- `CORS_ORIGIN` — Comma-separated list of allowed frontend origins (e.g. `http://localhost:3000,https://defenderszone.com`). Never `*`.

## Deploying to Vercel

Vercel's Express support automatically detects `src/app.ts` (`export default app`) with zero `vercel.json` configuration required.

1. Push `defenders-zone-server` to its own Git repository and import it into Vercel.
2. Add `MONGODB_URI` and `CORS_ORIGIN` in the Vercel project's **Environment Variables** settings.
3. Deploy.
