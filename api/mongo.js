import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const DB_NAME = process.env.MONGODB_DB || 'edudiscovery';

export async function getMongoDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      globalThis._mongoClientPromise = null;
      throw err;
    });
  }

  const client = await globalThis._mongoClientPromise;
  return client.db(DB_NAME);
}
