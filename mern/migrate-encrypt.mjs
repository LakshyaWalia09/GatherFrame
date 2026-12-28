/**
 * One-shot idempotent migration: encrypts any legacy plaintext GridFS blobs
 * (image, thumb, original) and photos.faces arrays with AES-256-GCM.
 *
 * Usage:
 *   DATA_ENCRYPTION_KEY=<64-hex-key> MONGO_URL=mongodb://mongo:27017 MONGO_DB=gatherframe_app node mern/migrate-encrypt.mjs
 */
import { GridFSBucket, MongoClient } from 'mongodb';
import { Readable } from 'node:stream';
import { encryptBuffer, encryptJSON, getEncryptionKey, isEncryptedBuffer } from './crypto.mjs';
import { readFile, saveFile } from './jobs.mjs';

getEncryptionKey();

const client = await new MongoClient(process.env.MONGO_URL || 'mongodb://mongo:27017').connect();
const db = client.db(process.env.MONGO_DB || 'gatherframe_app');
const photos = db.collection('photos');
const bucket = new GridFSBucket(db);

let blobsEncrypted = 0;
let facesEncrypted = 0;
let skipped = 0;

for await (const photo of photos.find({})) {
  const sets = {};
  const oldFiles = [];

  for (const field of ['image', 'thumb', 'original']) {
    const fileId = photo[field];
    if (!fileId) continue;
    const raw = await readFile(bucket, fileId);
    if (isEncryptedBuffer(raw)) {
      skipped++;
      continue;
    }
    const encrypted = encryptBuffer(raw);
    const nextId = await saveFile(bucket, Readable.from(encrypted), photo.name || field);
    sets[field] = nextId;
    oldFiles.push(fileId);
    blobsEncrypted++;
  }

  if (Array.isArray(photo.faces)) {
    sets.faces = encryptJSON(photo.faces);
    facesEncrypted++;
  }

  if (Object.keys(sets).length) {
    await photos.updateOne({ _id: photo._id }, { $set: sets });
    await Promise.allSettled(oldFiles.map((id) => bucket.delete(id)));
  }
}

console.log(JSON.stringify({ ok: true, blobsEncrypted, facesEncrypted, skipped }));
await client.close();
