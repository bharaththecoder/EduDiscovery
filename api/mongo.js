import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const DB_NAME = process.env.MONGODB_DB || 'edudiscovery';

export async function getMongoDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      retryWrites: true,
      retryReads: true,
    });
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      globalThis._mongoClientPromise = null;
      throw err;
    });
  }

  const client = await globalThis._mongoClientPromise;
  const db = client.db(DB_NAME);

  if (!globalThis._mongoIndexesEnsured) {
    globalThis._mongoIndexesEnsured = true;
    Promise.all([
      db.collection('colleges').createIndex({ id: 1 }, { unique: true, background: true }),
      db.collection('reviews').createIndex({ collegeId: 1, createdAt: -1 }, { background: true }),
    ]).catch(() => {
      // Non-fatal if index creation is restricted or already exists with different options
    });
  }

  return db;
}
