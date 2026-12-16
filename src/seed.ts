import { getDb } from './config/db.js';

const demoProducts = [
  { name: 'Defender Short Sock - Black', brand: 'Redtape', price: 250, image: '/products/short-black.jpg', category: 'short' },
  { name: 'Defender Short Sock - White', brand: 'Redtape', price: 250, image: '/products/short-white.jpg', category: 'short' },
  { name: 'Defender Short Sock - Grey', brand: 'Nike', price: 300, image: '/products/short-grey.jpg', category: 'short' },
  { name: 'Defender Semi Long Sock - Black', brand: 'Redtape', price: 320, image: '/products/semi-black.jpg', category: 'semi-long' },
  { name: 'Defender Semi Long Sock - Red', brand: 'Nike', price: 350, image: '/products/semi-red.jpg', category: 'semi-long' },
  { name: 'Defender Performance Sock - Navy', brand: 'Nike', price: 400, image: '/products/performance-navy.jpg', category: 'performance' },
];

async function seed() {
  const db = await getDb();
  const products = db.collection('products');

  const count = await products.countDocuments();
  if (count > 0) {
    console.log(`products collection already has ${count} items, skipping seed`);
    process.exit(0);
  }

  const result = await products.insertMany(
    demoProducts.map((product) => ({ ...product, createdAt: new Date() })),
  );

  console.log(`Inserted ${result.insertedCount} demo products`);
  process.exit(0);
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});