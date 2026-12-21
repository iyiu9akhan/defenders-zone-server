# AGENTS.md — Defenders Zone Server

Guide for AI assistants working in `defenders-zone-server`.

## Purpose & Stack
- **Purpose**: Backend API for the Defenders Zone e-commerce store (product catalog and order placement).
- **Stack**: Node.js (ESM), Express 5, TypeScript, native `mongodb` driver against MongoDB Atlas (`DefenderZoneDB`), deployed on Vercel (`src/app.ts` exports `default app`).

## Folder Structure
```text
src/
├── app.ts              # Express app, CORS, JSON middleware, routes, export default app (no listen)
├── server.ts           # Local dev entry point (calls app.listen)
├── product.route.ts    # GET /products, GET /products/slug/:slug, GET /products/:id
├── order.route.ts      # POST /orders
├── seed.ts             # Upserts products into MongoDB by slug
├── config/
│   ├── db.ts           # MongoDB Atlas connection helper getDb()
│   └── delivery.ts     # DELIVERY_CHARGE constants, location data, delivery-area detection
└── data/
    └── products.ts     # Source catalog data for seeding
```

## Environment Variables
- `PORT`: Local dev server port (default `5000`).
- `DB_USER`: MongoDB Atlas username (used by `src/config/db.ts`).
- `DB_PASS`: MongoDB Atlas password (used by `src/config/db.ts`).
- `CORS_ORIGIN`: Comma-separated allowed origins (never `*`). Must include `http://localhost:3000` and the production frontend URL.

## Endpoints

### Health
- `GET /` -> `"Server is running"`
- `GET /api/hello` -> `{ ok: true, message: "Backend is running", time: string }`

### Products (`/products`)
- `GET /products` -> `200` array of product documents (`500` `{ ok: false, message }`).
- `GET /products/slug/:slug` -> `200` product document, or `404` `{ ok: false, message: "Product not found" }`.
- `GET /products/:id` -> `200` product document by MongoDB `_id`, `400` if invalid ObjectId, `404` if not found.

### Orders (`/orders`)
- `POST /orders`
  - **Request body**:
    ```json
    {
      "customer": {
        "name": "string (1..80)",
        "phone": "string (Bangladesh mobile ^01[3-9]\\d{8}$ after stripping spaces/dashes)",
        "houseNo": "string (1..120)",
        "roadNo": "string (optional, 0..120)",
        "division": "string (1..120)",
        "district": "string (1..120)",
        "upazila": "string (1..120)",
        "note": "string (optional, 0..300)"
      },
      "items": [
        { "productId": "dz-1001", "color": "Black", "size": "Short", "quantity": 2 }
      ]
    }
    ```
  - **Request body notes**: Location values may be canonical English names, Bangla names or IDs from the `bangladesh-geo-data` dataset. `city` is accepted as a legacy alias for `district`; `thana` and `area` are accepted as legacy aliases for `upazila`. The server validates that the district belongs to the division and the upazila/thana belongs to the district. `deliveryArea`, `deliveryCharge`, item prices, subtotal and total are ignored if sent; the server detects the delivery area and calculates all amounts itself.
  - **Responses**:
    - `201`: `{ ok: true, order }` (saved order document without `_id`).
    - `400`: `{ ok: false, message }` (validation error, invalid/missing location combination, unknown product, or out-of-stock color/size).
    - `500`: `{ ok: false, message: "Failed to place order" }`.

## `orders` Collection Document Shape
```ts
{
  orderId: string, // "DZ-ORD-YYMMDD-XXXX" (unique index)
  customer: {
    name, phone, houseNo, roadNo, note,
    division, district, upazila, thana, // canonical location names
    city, area, // legacy aliases: city = district, area = thana
  },
  deliveryArea: 'inside-dhaka' | 'outside-dhaka',
  items: [{
    productId: string,
    productCode: string,
    productName: string,
    color: string,
    size: string,
    price: number,     // always from DB, never from client
    quantity: number,  // integer 1..10
    lineTotal: number,
  }],
  subtotal: number,
  deliveryCharge: number,
  total: number,
  status: 'pending',
  createdAt: Date,
}
```

## Delivery Charges & Seeding
- **Delivery charges**: Defined in `src/config/delivery.ts` (`DELIVERY_CHARGE`: inside Dhaka ৳70, outside Dhaka ৳120). Server is the source of truth; keep in sync with client `config/site.ts`.
- **Delivery area detection**: `resolveOrderLocation()` in `src/config/delivery.ts` validates the full Division -> District -> Upazila/Thana hierarchy against the complete `bangladesh-geo-data` mapping (8 divisions, 64 districts, 495 upazilas, 639 thanas). Only thanas assigned to DNCC or DSCC in Dhaka district are `inside-dhaka`; every other district and Dhaka's outlying areas (Savar, Dhamrai, Keraniganj, Nawabganj, Dohar, Ashulia) are `outside-dhaka`. It returns `null` for an incomplete, unknown or mismatched location, and the order is rejected instead of guessing a charge. `resolveDeliveryArea()` remains as a backwards-compatible wrapper.
- **Seeding products**: `npm run seed` runs `src/seed.ts`, which creates a unique index on `slug` and upserts all items from `src/data/products.ts` by `slug`.

## Rules for Future Changes
- Keep files simple, beginner-readable, and well-commented.
- Never trust client-sent prices, totals, location IDs/names, delivery area or delivery charges; always validate the location hierarchy, compute prices from the `products` collection, detect the delivery area from the validated location, and read delivery charges from `src/config/delivery.ts`.
- Never add a public `GET` endpoint for orders (customer data must not be publicly readable).
- Do not modify `src/config/db.ts` connection logic.
- Always run `npm run typecheck` and `npm run build` before finishing.
