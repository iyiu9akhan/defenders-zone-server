import 'dotenv/config';
import { MongoClient, ServerApiVersion, type Db } from 'mongodb';

const globalForMongo = globalThis as typeof globalThis & {
  __mongoClientPromise?: Promise<MongoClient>;
};

function createClientPromise(): Promise<MongoClient> {
  const { DB_USER, DB_PASS } = process.env;
  if (!DB_USER || !DB_PASS) {
    throw new Error('Missing DB_USER or DB_PASS in environment variables');
  }

  const client = new MongoClient(
    `mongodb+srv://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASS)}@cluster0.joq5z4d.mongodb.net/?retryWrites=true&w=majority`,
    {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      socketTimeoutMS: 20000,
      maxIdleTimeMS: 60000,
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    },
  );

  return client.connect().catch((err) => {
    globalForMongo.__mongoClientPromise = undefined;
    throw err;
  });
}

// Reuse a cached global MongoClient promise across serverless invocations
export async function getDb(): Promise<Db> {
  if (!globalForMongo.__mongoClientPromise) {
    globalForMongo.__mongoClientPromise = createClientPromise();
  }

  const connectedClient = await globalForMongo.__mongoClientPromise;
  return connectedClient.db('DefenderZoneDB');
}