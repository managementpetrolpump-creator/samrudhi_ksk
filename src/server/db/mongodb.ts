import mongoose from "mongoose";
import { getMongoUri } from "@/lib/env";

interface Cache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: Cache | undefined;
}

const cache: Cache = global.mongooseCache ?? { conn: null, promise: null };
global.mongooseCache = cache;

export default async function connectDB() {
  const uri = getMongoUri();
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      maxPoolSize: 10,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 10_000,
    });
  }
  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
}
