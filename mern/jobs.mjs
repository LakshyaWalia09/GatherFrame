import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { decryptBuffer, encryptBuffer, encryptJSON } from './crypto.mjs';
import { envInt } from './env.mjs';

export async function saveFile(bucket, source, filename) {
  const upload = bucket.openUploadStream(filename);
  try {
    await pipeline(source, upload);
    return upload.id;
  } catch (error) {
    await bucket.delete(upload.id).catch(() => {});
    throw error;
  }
}

export async function readFile(bucket, id) {
  const chunks = [];
  for await (const chunk of bucket.openDownloadStream(id)) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const inferLimit = envInt('INFER_CONCURRENCY', 2, { min: 1 });
const maxInferQueue = envInt('MAX_INFER_QUEUE', 30, { min: 1 });
let activeInfers = 0;
const inferQueue = [];

class QueueBusyError extends Error {
  constructor() {
    super('Photo matching is busy right now. Please try again in a few seconds.');
    this.status = 503;
    this.retryAfter = 5;
  }
}

async function withInferSlot(fn) {
  if (activeInfers >= inferLimit) {
    if (inferQueue.length >= maxInferQueue) {
      throw new QueueBusyError();
    }
    await new Promise((resolve) => inferQueue.push(resolve));
  }
  activeInfers++;
  try {
    return await fn();
  } finally {
    activeInfers--;
    const next = inferQueue.shift();
    if (next) next();
  }
}

export async function infer(path, bytes) {
  const url = new URL(path, process.env.VISION_URL || 'http://vision:8000');
  const attempt = async () => withInferSlot(async () => {
    const response = await fetch(url, {
      method: 'POST', body: bytes, signal: AbortSignal.timeout(240_000),
      headers: { 'Content-Type': 'application/octet-stream' },
    });
    if (response.ok) return response.json();
    const body = await response.json().catch(() => ({}));
    throw Object.assign(new Error(body.detail || 'Photo processing is temporarily unavailable.'),
      { status: response.status < 500 ? response.status : 503 });
  });
  for (let tries = 0; tries < 2; tries++) {
    try {
      return await attempt();
    } catch (error) {
      if (tries === 0 && error.status === 503 && !(error instanceof QueueBusyError)) {
        await delay(120 + Math.floor(Math.random() * 180));
        continue;
      }
      throw error;
    }
  }
}

async function workerLoop(photos, bucket, signal, events) {
  while (!signal.aborted) {
    try {
      const lease = randomUUID();
      const photo = await photos.findOneAndUpdate({
        $or: [{ state: 'queued' }, { state: 'working', leaseUntil: { $lt: new Date() } }],
      }, {
        $set: { state: 'working', lease, leaseUntil: new Date(Date.now() + 300_000) },
        $inc: { attempts: 1 },
      }, { sort: { _id: 1 }, returnDocument: 'after' });
      if (!photo) {
        await delay(1500);
        continue;
      }
      const staged = [];
      try {
        const originalBytes = decryptBuffer(await readFile(bucket, photo.original));
        const result = await infer('/process', originalBytes);
        for (const key of ['image', 'thumb']) {
          const encrypted = encryptBuffer(Buffer.from(result[key], 'base64'));
          staged.push(await saveFile(bucket, Readable.from(encrypted), photo.name));
        }
        let sharedUpdate = {};
        if (photo.shared === null && events) {
          const event = await events.findOne({ _id: photo.event }, { projection: { autoApprove: 1 } });
          if (event && event.autoApprove !== false) {
            const blocked = photo.digest
              ? await photos.findOne({ event: photo.event, digest: photo.digest, shared: false }, { projection: { _id: 1 } })
              : null;
            if (!blocked) sharedUpdate = { shared: true };
          }
        }
        const update = await photos.updateOne({ _id: photo._id, lease }, {
          $set: { image: staged[0], thumb: staged[1], faces: encryptJSON(result.faces),
            state: result.faces.length ? 'ready' : 'empty', ...sharedUpdate },
          $unset: { lease: '', leaseUntil: '', original: '', error: '' },
        });
        if (!update.matchedCount) {
          await Promise.allSettled(staged.map((id) => bucket.delete(id)));
        } else {
          await bucket.delete(photo.original).catch(console.error);
        }
      } catch (error) {
        await Promise.allSettled(staged.map((id) => bucket.delete(id)));
        const retry = photo.attempts < 3 && !(error.status >= 400 && error.status < 500);
        await photos.updateOne({ _id: photo._id, lease }, {
          $set: { state: retry ? 'queued' : 'failed', error: error.message },
          $unset: { lease: '', leaseUntil: '' },
        });
        if (retry) await delay(3000);
      }
    } catch (error) {
      console.error('Photo worker:', error.message);
      await delay(3000);
    }
  }
}

export async function runJobs(photos, bucket, signal, events) {
  const count = envInt('JOB_CONCURRENCY', 1, { min: 1, max: 8 });
  await Promise.all(Array.from({ length: count }, () => workerLoop(photos, bucket, signal, events)));
}
