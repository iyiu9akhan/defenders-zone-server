import express, {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import type { DeliveryArea } from './config/delivery.js';

export const telemetryRouter = Router();

// Telemetry bodies are tiny; reject anything larger than 8kb before parsing.
telemetryRouter.use(express.json({ limit: '8kb' }));

const STAGES = ['submit_error', 'http_4xx', 'http_5xx', 'timeout'] as const;
type CheckoutErrorStage = (typeof STAGES)[number];

const DELIVERY_AREAS: readonly DeliveryArea[] = ['inside-dhaka', 'outside-dhaka'];

// Strict allowlist: only these fields are ever read, logged or returned.
// Anything else in the body (including PII such as phone, address, name or
// note) is ignored and never written to the logs.
const ALLOWED_FIELDS = [
  'stage',
  'status',
  'errorName',
  'errorMessage',
  'isFbWebView',
  'isIgWebView',
  'userAgentSnippet',
  'pathname',
  'deliveryArea',
] as const;

const MAX_LENGTHS = {
  errorName: 120,
  errorMessage: 500,
  userAgentSnippet: 200,
  pathname: 200,
} as const;

interface CheckoutErrorPayload {
  stage: CheckoutErrorStage;
  status?: number;
  errorName?: string;
  errorMessage?: string;
  isFbWebView?: boolean;
  isIgWebView?: boolean;
  userAgentSnippet?: string;
  pathname?: string;
  deliveryArea?: DeliveryArea;
}

interface FieldError {
  field: string;
  message: string;
}

type ValidationResult =
  | { data: CheckoutErrorPayload }
  | { error: FieldError };

// Remove control characters, collapse whitespace, redact common PII patterns
// that could accidentally end up inside free-text fields, then bound the
// length. This keeps each log entry short and on a single line.
function sanitizeText(value: string, maxLength: number): string {
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const redacted = cleaned
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(?:\+?88)?01[3-9][\s-]?\d{4}[\s-]?\d{4}/g, '[phone]')
    .replace(/\d{6,}/g, '[number]');

  return redacted.slice(0, maxLength).trim();
}

function readOptionalString(
  body: Record<string, unknown>,
  key: keyof typeof MAX_LENGTHS,
): string | FieldError {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === '') return '';

  if (typeof raw !== 'string') {
    return { field: key, message: `${key} must be text` };
  }

  return sanitizeText(raw, MAX_LENGTHS[key]);
}

function readOptionalStatus(raw: unknown): number | undefined | FieldError {
  if (raw === undefined || raw === null || raw === '') return undefined;

  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 100 || raw > 599) {
    return { field: 'status', message: 'status must be an integer between 100 and 599' };
  }

  return raw;
}

function readOptionalBoolean(
  raw: unknown,
  key: 'isFbWebView' | 'isIgWebView',
): boolean | undefined | FieldError {
  if (raw === undefined || raw === null) return undefined;

  if (typeof raw !== 'boolean') {
    return { field: key, message: `${key} must be a boolean` };
  }

  return raw;
}

function readOptionalDeliveryArea(raw: unknown): DeliveryArea | undefined | FieldError {
  if (raw === undefined || raw === null || raw === '') return undefined;

  if (typeof raw !== 'string' || !DELIVERY_AREAS.includes(raw as DeliveryArea)) {
    return {
      field: 'deliveryArea',
      message: `deliveryArea must be one of: ${DELIVERY_AREAS.join(', ')}`,
    };
  }

  return raw as DeliveryArea;
}

// Only read the allowlisted fields and validate each one with a clear,
// field-specific error message.
function validateCheckoutError(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: { field: 'body', message: 'Invalid request body' } };
  }

  const record = body as Record<string, unknown>;

  const stage = record.stage;
  if (typeof stage !== 'string' || !STAGES.includes(stage as CheckoutErrorStage)) {
    return {
      error: { field: 'stage', message: `stage must be one of: ${STAGES.join(', ')}` },
    };
  }

  const status = readOptionalStatus(record.status);
  if (typeof status === 'object') return { error: status };

  const errorName = readOptionalString(record, 'errorName');
  if (typeof errorName === 'object') return { error: errorName };

  const errorMessage = readOptionalString(record, 'errorMessage');
  if (typeof errorMessage === 'object') return { error: errorMessage };

  const isFbWebView = readOptionalBoolean(record.isFbWebView, 'isFbWebView');
  if (typeof isFbWebView === 'object') return { error: isFbWebView };

  const isIgWebView = readOptionalBoolean(record.isIgWebView, 'isIgWebView');
  if (typeof isIgWebView === 'object') return { error: isIgWebView };

  const userAgentSnippet = readOptionalString(record, 'userAgentSnippet');
  if (typeof userAgentSnippet === 'object') return { error: userAgentSnippet };

  let pathname = readOptionalString(record, 'pathname');
  if (typeof pathname === 'object') return { error: pathname };
  if (pathname) {
    // Keep only the path: drop query strings and hashes, which may contain PII.
    pathname = pathname.split('?')[0].split('#')[0];
    if (!pathname.startsWith('/')) {
      return { error: { field: 'pathname', message: 'pathname must start with "/"' } };
    }
  }

  const deliveryArea = readOptionalDeliveryArea(record.deliveryArea);
  if (typeof deliveryArea === 'object') return { error: deliveryArea };

  const data: CheckoutErrorPayload = {
    stage: stage as CheckoutErrorStage,
    ...(status !== undefined ? { status } : {}),
    ...(errorName ? { errorName } : {}),
    ...(errorMessage ? { errorMessage } : {}),
    ...(isFbWebView !== undefined ? { isFbWebView } : {}),
    ...(isIgWebView !== undefined ? { isIgWebView } : {}),
    ...(userAgentSnippet ? { userAgentSnippet } : {}),
    ...(pathname ? { pathname } : {}),
    ...(deliveryArea ? { deliveryArea } : {}),
  };

  // Guard against a future edit accidentally widening the allowlist.
  for (const key of Object.keys(data)) {
    if (!(ALLOWED_FIELDS as readonly string[]).includes(key)) {
      return { error: { field: key, message: `${key} is not accepted` } };
    }
  }

  return { data };
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_MAX_BUCKETS = 10_000;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateLimitBuckets = new Map<string, RateLimitBucket>();

// Best-effort, in-memory fixed-window rate limit per client. This is not an
// authentication boundary; it only stops a single client flooding telemetry.
function consumeRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    // Prune expired buckets so the map cannot grow without bound.
    if (rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
      for (const [bucketKey, value] of rateLimitBuckets) {
        if (value.resetAt <= now) rateLimitBuckets.delete(bucketKey);
      }
      if (rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
        const oldestKey = rateLimitBuckets.keys().next().value;
        if (oldestKey !== undefined) rateLimitBuckets.delete(oldestKey);
      }
    }

    rateLimitBuckets.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

// req.ip is only meaningful behind a proxy when Express trusts it, so fall
// back to the first X-Forwarded-For entry for a best-effort per-client key.
function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const firstForwarded =
    typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined;

  return firstForwarded || req.ip || req.socket.remoteAddress || 'unknown';
}

// POST /telemetry/checkout-error -> accept a small, PII-free error report,
// log it as one structured line and return 202. Nothing is stored in MongoDB.
telemetryRouter.post('/checkout-error', (req: Request, res: Response) => {
  const limit = consumeRateLimit(getClientKey(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    return res.status(429).json({
      ok: false,
      message: 'Too many telemetry requests, please retry later',
    });
  }

  const validation = validateCheckoutError(req.body);
  if ('error' in validation) {
    return res.status(400).json({
      ok: false,
      field: validation.error.field,
      message: validation.error.message,
    });
  }

  // Single-line JSON goes to stdout: the terminal in local dev and the
  // Function logs in Vercel. The raw request body is never logged.
  console.info(
    JSON.stringify({
      type: 'checkout_error',
      receivedAt: new Date().toISOString(),
      ...validation.data,
    }),
  );

  return res.status(202).json({ ok: true });
});

// Turn body-parser failures (invalid JSON or an oversized payload) into the
// same small JSON error shape instead of Express's default HTML error page.
telemetryRouter.use(
  (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof error === 'object' &&
      error !== null &&
      'status' in error &&
      typeof error.status === 'number'
        ? error.status
        : 400;

    return res.status(status).json({
      ok: false,
      message: status === 413 ? 'Telemetry payload is too large' : 'Invalid JSON payload',
    });
  },
);
