import { randomInt } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb } from './config/db.js';
import {
  DELIVERY_CHARGE,
  resolveOrderLocationDetailed,
} from './config/delivery.js';

export const orderRouter = Router();

// Module-level flag so we only create the unique orderId index once per server/container lifecycle
let orderIndexCreated = false;

// ONE-TIME index initialization (runs once per process lifetime)
const ensureIndexes = async () => {
  const db = await getDb();
  const ordersCollection = db.collection('orders');

  // Ensure unique index on orderId (idempotent across retries)
  if (!orderIndexCreated) {
    await ordersCollection.createIndex({ orderId: 1 }, { unique: true });
    orderIndexCreated = true;
  }

  // Ensure unique sparse index on idempotencyKey (only when provided)
  await ordersCollection.createIndex(
    { idempotencyKey: 1 },
    { unique: true, sparse: true }
  );

  // Also ensure product.id index for fast lookup (was missing, caused full collection scans)
  const productsCollection = db.collection<ProductDoc>('products');
  await productsCollection.createIndex({ id: 1 });
};

// Run once immediately so the first request isn't blocked
ensureIndexes().catch(() => {/* best‑effort; indexes may already exist */});

// Accept idempotency key from header or body
function getIdempotencyKey(req: Request): string | undefined {
  // Prefer header, fall back to body field
  const headerKey = req.headers['idempotency-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  if (req.body && typeof req.body.idempotencyKey === 'string') {
    return req.body.idempotencyKey.trim();
  }
  return undefined;
}

// Timeout guard: 16s from the moment the handler starts
const withTimeout = async <T>(
  promise: Promise<T>,
  res: Response,
  timeoutMs = 16000
): Promise<T | undefined> => {
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    if (!res.headersSent) {
      res.status(504).json({ error: 'Order request timed out. Please retry safely.' });
    }
  }, timeoutMs);

  try {
    const result = await promise;
    clearTimeout(timer);
    return result;
  } catch (error) {
    clearTimeout(timer);
    if (!timedOut && !res.headersSent) {
      res.status(504).json({ error: 'Order request timed out. Please retry safely.' });
    }
    throw error;
  }
}

// POST /orders -> validate order, verify stock and prices from DB, save order, and return 201
orderRouter.post('/', async (req: Request, res: Response) => {
  const validation = validateOrderPayload(req.body);
  if ('error' in validation) {
    return res.status(400).json({ ok: false, message: validation.error });
  }

  const { customer, items } = validation.data;

  // Validate the Division -> District -> Upazila/Thana hierarchy and detect
  // the delivery area from it; never trust a client-sent area or charge.
  const locationResult = resolveOrderLocationDetailed(
    customer.division,
    customer.district,
    customer.upazila,
  );
  if ('error' in locationResult) {
    return res.status(400).json({
      ok: false,
      field: locationResult.error.field,
      message: locationResult.error.message,
    });
  }

  const location = locationResult.location;
  const deliveryArea = location.deliveryArea;

  // Store canonical location names. The legacy city/area fields are kept
  // alongside the new district/upazila/thana fields for compatibility.
  const storedCustomer = {
    ...customer,
    division: location.division,
    district: location.district,
    upazila: location.upazila,
    thana: location.thana,
    city: location.district,
    area: location.thana,
  };

  // Idempotency: if a key was provided, return the existing order if any
  const idempotencyKey = getIdempotencyKey(req);
  if (idempotencyKey) {
    try {
      const db = await getDb();
      const ordersCollection = db.collection('orders');
      const exact = await ordersCollection.findOne({ idempotencyKey });
      if (exact) {
        return res.status(200).json({ ok: true, order: exact });
      }
    } catch (_) {
      // continue to normal flow if DB check fails
    }
  }

  // Execute the core order logic with a 16s timeout guard
  const handleOrder = async (): Promise<Response> => {
    try {
      const db = await getDb();

      // Load all requested products from the database by their custom id field
      const productIds = [...new Set(items.map((item) => item.productId))];
      const products = await db
        .collection<ProductDoc>('products')
        .find({ id: { $in: productIds } })
        .toArray();

      const productById = new Map<string, ProductDoc>();
      for (const product of products) {
        productById.set(product.id, product);
      }

      // Verify each item exists, its color & size are in stock, and compute totals from DB prices
      const orderItems = [];
      let subtotal = 0;

      for (const item of items) {
        const product = productById.get(item.productId);
        if (!product) {
          return res.status(400).json({ ok: false, message: `Product not found: ${item.productId}` });
        }

        const matchedColor = product.colors?.find((c) => c.name === item.color);
        if (!matchedColor || !matchedColor.inStock) {
          return res.status(400).json({
            ok: false,
            message: `Color "${item.color}" is out of stock for ${product.name}`,
          });
        }

        const matchedSize = product.sizes?.find((s) => s.label === item.size);
        if (!matchedSize || !matchedSize.inStock) {
          return res.status(400).json({
            ok: false,
            message: `Size "${item.size}" is out of stock for ${product.name}`,
          });
        }

        const price = product.price;
        const lineTotal = price * item.quantity;
        subtotal += lineTotal;

        orderItems.push({
          productId: product.id,
          productCode: product.code,
          productName: product.name,
          color: item.color,
          size: item.size,
          price,
          quantity: item.quantity,
          lineTotal,
        });
      }

      const deliveryCharge = DELIVERY_CHARGE[deliveryArea];
      const total = subtotal + deliveryCharge;

      // Ensure unique indexes (orderId and idempotencyKey) — one-time only
      const ordersCollection = db.collection('orders');
      if (!orderIndexCreated) {
        await ordersCollection.createIndex({ orderId: 1 }, { unique: true });
        orderIndexCreated = true;
      }
      // Also ensure idempotencyKey index (sparse unique)
      await ordersCollection.createIndex(
        { idempotencyKey: 1 },
        { unique: true, sparse: true }
      );

      const createdAt = new Date();

      // Build the order document with optional idempotencyKey
      const orderToSave: any = {
        orderId: generateOrderId(),
        customer: storedCustomer,
        deliveryArea,
        items: orderItems,
        subtotal,
        deliveryCharge: DELIVERY_CHARGE[deliveryArea],
        total,
        status: 'pending' as const,
        createdAt,
      };

      // Attach idempotencyKey if provided (for deduplication on retry)
      if (idempotencyKey) {
        orderToSave.idempotencyKey = idempotencyKey;
      }

      // Insert the order, retrying up to 3 times if a generated orderId collides (error code 11000)
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await ordersCollection.insertOne(orderToSave);
          // If an idempotencyKey was provided, also store it for future look‑ups
          if (idempotencyKey) {
            // Best‑effort re‑query in case of race; ignore not‑found
            await ordersCollection.updateOne(
              { orderId: orderToSave.orderId },
              { $set: { idempotencyKey: idempotencyKey } }
            );
          }
          return res.status(201).json({ ok: true, order: orderToSave });
        } catch (insertError) {
          const isDuplicateKey =
            typeof insertError === 'object' &&
            insertError !== null &&
            'code' in insertError &&
            insertError.code === 11000;

          if (isDuplicateKey && attempt < 3) {
            // Collision on orderId — retry with a new ID
            // Regenerate orderId before continuing the retry loop
            orderToSave.orderId = generateOrderId();
            continue;
          }
          // If it's a duplicate key on idempotencyKey, fetch and return the existing order
          if (isDuplicateKey && idempotencyKey) {
            try {
              const existing = await ordersCollection.findOne({ idempotencyKey });
              if (existing) {
                return res.status(200).json({ ok: true, order: existing });
              }
            } catch (_) {
              // ignore
            }
          }
          throw insertError;
        }
      }

      return res.status(500).json({ ok: false, message: 'Failed to place order' });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ ok: false, message: 'Failed to place order' });
    }
  };

  return withTimeout(handleOrder(), res, 16000);
});

// Validate and normalize the incoming POST /orders request body without trusting any client prices
function validateOrderPayload(
  body: unknown,
): { data: ValidatedOrderPayload } | { error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body' };
  }

  const record = body as Record<string, unknown>;

  // Validate customer object and its required/optional fields
  if (!record.customer || typeof record.customer !== 'object' || Array.isArray(record.customer)) {
    return { error: 'Customer details are required' };
  }
  const rawCustomer = record.customer as Record<string, unknown>;

  const name = readRequiredString(rawCustomer, 'name', 'Name', 80);
  if (typeof name !== 'string') return name;

  const rawPhone = readRequiredString(rawCustomer, 'phone', 'Phone', 25);
  if (typeof rawPhone !== 'string') return rawPhone;

  // Strip spaces and dashes before checking Bangladesh mobile format (013-019 + 8 digits)
  const phone = rawPhone.replace(/[\s-]+/g, '');
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    return { error: 'Phone must be a valid Bangladesh mobile number (e.g. 01712345678)' };
  }

  const houseNo = readRequiredString(rawCustomer, 'houseNo', 'House no', 120);
  if (typeof houseNo !== 'string') return houseNo;

  const roadNo = readOptionalString(rawCustomer, 'roadNo', 'Road no', 120);
  if (typeof roadNo !== 'string') return roadNo;

  const division = readRequiredString(rawCustomer, 'division', 'Division', 120);
  if (typeof division !== 'string') return division;

  // Accept the new structured names and the legacy city/area field names.
  const district = readFirstRequiredString(
    rawCustomer,
    ['district', 'districtId', 'city'],
    'District',
    120,
  );
  if (typeof district !== 'string') return district;

  const upazila = readFirstRequiredString(
    rawCustomer,
    ['upazila', 'upazilaId', 'thana', 'thanaId', 'area'],
    'Upazila / Thana',
    120,
  );
  if (typeof upazila !== 'string') return upazila;

  const note = readOptionalString(rawCustomer, 'note', 'Note', 300);
  if (typeof note !== 'string') return note;

  // Any client-sent deliveryArea or delivery charge is deliberately ignored:
  // the server detects the area from the address and calculates the charge.

  // Validate items array (1 to 20 items)
  if (!Array.isArray(record.items) || record.items.length === 0) {
    return { error: 'Order must contain at least one item' };
  }
  if (record.items.length > 20) {
    return { error: 'Order cannot contain more than 20 items' };
  }

  const items: OrderItemInput[] = [];
  for (let i = 0; i < record.items.length; i++) {
    const rawItem = record.items[i];
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return { error: `Item ${i + 1} is invalid` };
    }
    const itemRecord = rawItem as Record<string, unknown>;

    const productId = readRequiredString(itemRecord, 'productId', `Item ${i + 1} productId`, 80);
    if (typeof productId !== 'string') return productId;

    const color = readRequiredString(itemRecord, 'color', `Item ${i + 1} color`, 60);
    if (typeof color !== 'string') return color;

    const size = readRequiredString(itemRecord, 'size', `Item ${i + 1} size`, 60);
    if (typeof size !== 'string') return size;

    const qty = itemRecord.quantity;
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      return { error: `Item ${i + 1} quantity must be an integer between 1 and 10` };
    }

    items.push({ productId, color, size, quantity: qty });
  }

  return {
    data: {
      customer: { name, phone, houseNo, roadNo, division, district, upazila, note },
      items,
    },
  };
}

// Generate an order ID in the format DZ-ORD-YYMMDD-XXXX using uppercase letters and digits
function generateOrderId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[randomInt(chars.length)];
  }

  return `DZ-ORD-${yy}${mm}${dd}-${suffix}`;
}

// Product type interfaces
interface CustomerInput {
  name: string;
  phone: string;
  houseNo: string;
  roadNo: string;
  division: string;
  district: string;
  upazila: string;
  note: string;
}

interface OrderItemInput {
  productId: string;
  color: string;
  size: string;
  quantity: number;
}

interface ValidatedOrderPayload {
  customer: CustomerInput;
  items: OrderItemInput[];
}

interface ProductColor {
  name: string;
  inStock: boolean;
}

interface ProductSize {
  label: string;
  inStock: boolean;
}

interface ProductDoc {
  id: string;
  code: string;
  name: string;
  price: number;
  colors: ProductColor[];
  sizes: ProductSize[];
}

// Read a required string field, trim it, and enforce a maximum character length
function readRequiredString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
): string | { error: string } {
  const raw = obj[key];
  if (typeof raw !== 'string') {
    return { error: `${label} is required` };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: `${label} is required` };
  }
  if (trimmed.length > maxLength) {
    return { error: `${label} must be at most ${maxLength} characters` };
  }
  return trimmed;
}

// Read the first present string field from a list of accepted aliases.
// This keeps the new structured fields compatible with the legacy city/area names.
function readFirstRequiredString(
  obj: Record<string, unknown>,
  keys: readonly string[],
  label: string,
  maxLength: number,
): string | { error: string } {
  const key = keys.find(
    (candidate) =>
      obj[candidate] !== undefined &&
      obj[candidate] !== null &&
      obj[candidate] !== '',
  );
  if (!key) {
    return { error: `${label} is required` };
  }
  return readRequiredString(obj, key, label, maxLength);
}

// Read an optional string field, trim it, and enforce a maximum character length
function readOptionalString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
): string | { error: string } {
  const raw = obj[key];
  if (raw === undefined || raw === null) {
    return '';
  }
  if (typeof raw !== 'string') {
    return { error: `${label} must be text` };
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLength) {
    return { error: `${label} must be at most ${maxLength} characters` };
  }
  return trimmed;
}