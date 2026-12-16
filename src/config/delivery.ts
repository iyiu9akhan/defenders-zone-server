// DEMO delivery charges in BDT. The owner will change these after confirming real charges.
// Keep in sync with the client file config/site.ts (the client only shows them; the server is the source of truth).
export const DELIVERY_CHARGE = {
  'inside-dhaka': 80,
  'outside-dhaka': 150,
} as const;

export type DeliveryArea = keyof typeof DELIVERY_CHARGE;
