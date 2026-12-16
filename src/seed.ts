import { getDb } from './config/db.js';
import { products } from './data/products.js';

async function seed() {
  const db = await getDb();
  const collection = db.collection('products');

  // 1. remove the old demo products first (they have no slug)
  const removed = await collection.deleteMany({ slug: { $exists: false } });

  // 2. now it is safe to create a unique index on slug
  await collection.createIndex({ slug: 1 }, { unique: true });

  // 3. upsert by slug: update if it exists, insert if it does not
  const result = await collection.bulkWrite(
    products.map((product) => ({
      updateOne: {
        filter: { slug: product.slug },
        update: {
          $set: { ...product, updatedAt: new Date() },
          $setOnInsert: { createdAt: new Date() },
        },
        upsert: true,
      },
    })),
  );

  console.log(`Removed demo products: ${removed.deletedCount}`);
  console.log(`Inserted: ${result.upsertedCount}, Updated: ${result.modifiedCount}`);
  process.exit(0);
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});