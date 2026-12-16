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
│   └── delivery.ts     # DELIVERY_CHARGE constants in BDT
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
        "area": "string (1..120)",
        "city": "string (1..120)",
        "division": "string (1..120)",
        "note": "string (optional, 0..300)"
      },
      "deliveryArea": "inside-dhaka | outside-dhaka",
      "items": [
        { "productId": "dz-1001", "color": "Black", "size": "Short", "quantity": 2 }
      ]
    }
    ```
  - **Responses**:
    - `201`: `{ ok: true, order }` (saved order document without `_id`).
    - `400`: `{ ok: false, message }` (validation error, unknown product, or out-of-stock color/size).
    - `500`: `{ ok: false, message: "Failed to place order" }`.

## `orders` Collection Document Shape
```ts
{
  orderId: string, // "DZ-ORD-YYMMDD-XXXX" (unique index)
  customer: { name, phone, houseNo, roadNo, area, city, division, note },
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
- **Delivery charges**: Defined in `src/config/delivery.ts` (`DELIVERY_CHARGE`). Server is the source of truth; keep in sync with client `config/site.ts`.
- **Seeding products**: `npm run seed` runs `src/seed.ts`, which creates a unique index on `slug` and upserts all items from `src/data/products.ts` by `slug`.

## Rules for Future Changes
- Keep files simple, beginner-readable, and well-commented.
- Never trust client-sent prices or totals; always compute prices from the `products` collection and delivery charges from `src/config/delivery.ts`.
- Never add a public `GET` endpoint for orders (customer data must not be publicly readable).
- Do not modify `src/config/db.ts` connection logic.
- Always run `npm run typecheck` and `npm run build` before finishing.
