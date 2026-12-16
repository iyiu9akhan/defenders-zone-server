import 'dotenv/config';
import { MongoClient, ServerApiVersion, type Db } from 'mongodb';

const client = new MongoClient(
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.joq5z4d.mongodb.net/?retryWrites=true&w=majority`,
  {
    maxPoolSize: 5,
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  },
);

export async function getDb(): Promise<Db> {
  if (!process.env.DB_USER || !process.env.DB_PASS) {
    throw new Error('Missing DB_USER or DB_PASS in environment variables');
  }

  // connect() is safe to call many times, it reuses the open connection
  await client.connect();
  return client.db('DefenderZoneDB');
}