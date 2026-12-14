import 'dotenv/config';
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);

let database = null;

export async function connectToMongoDB() {
  try {
    await client.connect();
    database = client.db('driveEase');
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.dir(err);
    throw err;
  }
}

export function getDb() {
  if (!database) {
    throw new Error('MongoDB is not connected');
  }

  return database;
}

export function getCollection(name) {
  return getDb().collection(name);
}

export async function ensureIndexes() {
  await getCollection("reviews").createIndex(
    { rentalId: 1 },
    { unique: true }
  );

  await getCollection("reviews").createIndex(
    { carId: 1, createdAt: -1 },
    { name: "reviews_carId_createdAt_idx" }
  );
}
