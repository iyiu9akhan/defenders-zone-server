import 'dotenv/config';

function parsePort(raw: string | undefined): number {
  if (!raw) return 5000;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid PORT value: "${raw}"`);
  }
  return parsed;
}

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw) return ['http://localhost:3000'];
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.includes('*')) {
    throw new Error('CORS_ORIGIN must not contain wildcard "*"');
  }

  return origins;
}

export const env = {
  port: parsePort(process.env.PORT),
  mongodbUri: process.env.MONGODB_URI?.trim() ?? '',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
};

export function requireMongoUri(): string {
  if (!env.mongodbUri) {
    throw new Error('Missing required environment variable: MONGODB_URI');
  }
  return env.mongodbUri;
}
