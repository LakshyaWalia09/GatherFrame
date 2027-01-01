import { GridFSBucket, MongoClient } from 'mongodb';
import { hashPassword, initEncryptionKey } from './crypto.mjs';

initEncryptionKey(); // Load, auto-generate (in Docker), or fail fast if invalid.

export const client = await new MongoClient(process.env.MONGO_URL || 'mongodb://mongo:27017').connect();
export const db = client.db(process.env.MONGO_DB || 'gatherframe_app');
export const users = db.collection('users');
export const sessions = db.collection('sessions');
export const pinSessions = db.collection('pin_sessions');
export const events = db.collection('events');
export const photos = db.collection('photos');
export const grants = db.collection('grants');
export const reviews = db.collection('face_reviews');
export const feedback = db.collection('guest_feedback');
export const visitors = db.collection('event_visitors');
export const statsCollections = { photos, feedback, visitors };
export const bucket = new GridFSBucket(db);

await Promise.all([
  users.createIndex({ email: 1 }, { unique: true }),
  users.createIndex({ role: 1 }, { unique: true, partialFilterExpression: { role: 'admin' } }),
  sessions.createIndex({ tokenHash: 1 }, { unique: true }),
  sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  pinSessions.createIndex({ tokenHash: 1 }, { unique: true }),
  pinSessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  events.createIndex({ invite: 1 }, { unique: true }),
  events.createIndex({ owner: 1, _id: -1 }),
  photos.createIndex({ event: 1, _id: 1 }),
  photos.createIndex({ event: 1, digest: 1, shared: 1 }),
  photos.createIndex({ state: 1, leaseUntil: 1 }),
  grants.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  feedback.createIndex({ event: 1, created: -1 }),
  visitors.createIndex({ event: 1 }),
  visitors.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
]);

// Optional bootstrap admin via env vars when no users exist yet.
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && await users.countDocuments() === 0) {
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const adminDoc = {
    email,
    name: (process.env.ADMIN_NAME || 'Admin').trim().slice(0, 70),
    role: 'admin',
    passwordHash: await hashPassword(process.env.ADMIN_PASSWORD),
    created: new Date(),
  };
  const { insertedId } = await users.insertOne(adminDoc);
  await events.updateMany({ owner: { $exists: false } }, { $set: { owner: insertedId } });
}
