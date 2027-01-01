import express, { Router } from 'express';
import { ZipFile } from 'yazl';
import { createHash, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { decryptBuffer, decryptJSON, hashToken, randomToken, verifyPassword } from '../crypto.mjs';
import { bucket, events, feedback, grants, photos, pinSessions, visitors } from '../db.mjs';
import { envInt } from '../env.mjs';
import { scores } from '../face-review.mjs';
import { infer, readFile } from '../jobs.mjs';
import { normalizeEventTheme } from '../theme.mjs';
import {
  PIN_TTL_MS,
  albumLimit,
  authLimit,
  cookieBase,
  guestLimit,
  hasPinUnlock,
  id,
  invalid,
  matchLimit,
  pinCookieName,
  published,
  requireInvite,
  requirePin,
  sharedQuery,
  streamPhoto,
} from '../middleware.mjs';

const minReferences = 3;
const maxZipStreams = envInt('MAX_ZIP_STREAMS', 16, { min: 1 });
let activeZipStreams = 0;

function pairedMatch(face, reference) {
  const { similarity, distance } = scores(face, reference);
  return similarity >= 0.55 && distance <= 0.45 ** 2;
}

async function authorizePhotos(rows, event, kind) {
  const expires = new Date(Date.now() + 900_000);
  const tickets = rows.map((photo) => ({
    _id: randomBytes(24).toString('base64url'), event, photo: photo._id, expires, kind,
  }));
  if (tickets.length) await grants.insertMany(tickets);
  return tickets.map((ticket) => ticket._id);
}

async function grantedPhoto(ticket) {
  const grant = await grants.findOne({ _id: ticket, expires: { $gt: new Date() } });
  if (!grant || !await events.findOne({ _id: grant.event, published: true, expires: { $gt: new Date() } }))
    return null;
  return photos.findOne({ ...sharedQuery(grant.event), _id: grant.photo });
}

async function grantedPhotos(tickets) {
  const now = new Date();
  const grantRows = await grants.find({ _id: { $in: tickets }, expires: { $gt: now } }).toArray();
  if (!grantRows.length) return [];
  const eventIds = [...new Set(grantRows.map(g => String(g.event)))].map(id);
  const liveEvents = await events.find(
    { _id: { $in: eventIds }, published: true, expires: { $gt: now } },
    { projection: { _id: 1 } },
  ).toArray();
  const liveSet = new Set(liveEvents.map(e => String(e._id)));
  const validGrants = grantRows.filter(g => liveSet.has(String(g.event)));
  if (!validGrants.length) return [];
  const photoRows = await photos.find(
    { _id: { $in: validGrants.map(g => g.photo) }, shared: true, state: { $in: ['ready', 'empty'] } },
    { projection: { image: 1, event: 1 } },
  ).toArray();
  const byId = new Map(photoRows.map(p => [String(p._id), p]));
  return validGrants.map(g => byId.get(String(g.photo))).filter(Boolean);
}

function trackDownload(req, res, event, counters) {
  if (req.method === 'HEAD') return;
  res.once('finish', () => {
    if (res.statusCode !== 200) return;
    events.updateOne({ _id: event }, { $inc: counters })
      .catch(error => console.error('Could not count download', error.message));
  });
}

const router = Router();

router.get('/album', guestLimit, requireInvite, async (req, res) => {
  const browser = req.get('x-event-browser') || '';
  if (/^[a-f0-9]{32}$/.test(browser)) {
    const { _id: event, expires } = req.event;
    await visitors.updateOne({ _id: event + ':' + browser }, { $setOnInsert: { event, expires } }, { upsert: true })
      .catch(error => { if (error.code !== 11000) console.error('Could not count guest visit', error.message); });
  }
  const pinRequired = Boolean(req.event.pinHash);
  const unlocked = await hasPinUnlock(req, req.event);
  res.json({
    title: req.event.title,
    published: req.event.published,
    pinRequired,
    unlocked,
    theme: normalizeEventTheme(req.event.theme),
  });
});

router.post('/album/unlock', authLimit, requireInvite, async (req, res) => {
  if (!req.event.pinHash) return res.json({ unlocked: true });
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!pin || !await verifyPassword(pin, req.event.pinHash)) {
    throw invalid(401, 'Incorrect event PIN.');
  }
  const token = randomToken(24);
  const expires = new Date(Date.now() + PIN_TTL_MS);
  await pinSessions.insertOne({ tokenHash: hashToken(token), event: req.event._id, expires });
  res.cookie(pinCookieName(req.event.invite), token, { ...cookieBase, maxAge: PIN_TTL_MS });
  res.json({ unlocked: true });
});

router.post('/album/crop-preview', guestLimit, requireInvite, requirePin, published,
  express.raw({ type: 'application/octet-stream', limit: '32mb' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw invalid(400, 'Choose a photo.');
    const { image } = await infer('/crop-preview', req.body);
    res.type('jpeg').send(Buffer.from(image, 'base64'));
  });

router.post('/album/match', matchLimit, requireInvite, requirePin, published,
  express.raw({ type: 'application/octet-stream', limit: '8mb' }), async (req, res) => {
    if (req.get('x-consent') !== 'yes' || !Buffer.isBuffer(req.body) || !req.body.length)
      throw invalid(400, `Upload at least ${minReferences} different, well-lit photos and confirm consent to search.`);
    const sizes = (req.get('x-photo-sizes') || String(req.body.length)).split(',').map(Number);
    if (sizes.length < minReferences || sizes.length > 20 || sizes.some((size) => !Number.isSafeInteger(size) || size < 1)
      || sizes.reduce((total, size) => total + size, 0) !== req.body.length)
      throw invalid(400, `Upload at least ${minReferences} different, well-lit photos of yourself (up to 20).`);
    const references = [];
    const seenHashes = new Set();
    let usableCount = 0;
    let anchor;
    let offset = 0;
    let message;
    for (const [index, size] of sizes.entries()) {
      const input = req.body.subarray(offset, offset + size);
      offset += size;
      const digest = createHash('sha256').update(input).digest('hex');
      if (seenHashes.has(digest)) {
        message ||= `Photo ${index + 1} is a duplicate. Choose a different photo.`;
        continue;
      }
      seenHashes.add(digest);
      try {
        const { faces } = await infer('/reference', input);
        if (!anchor) anchor = faces;
        const compatible = faces.some((view) => anchor.some((first) => pairedMatch(view, first)));
        if (compatible) {
          references.push(...faces);
          usableCount++;
        } else {
          message ||= `Photo ${index + 1} didn't match your first usable reference.`;
        }
      } catch (error) {
        if (error.status !== 422) throw error;
        message ||= `Photo ${index + 1}. ${error.message}`;
      }
    }
    if (usableCount < minReferences) {
      const detail = message ? ` ${message}` : '';
      throw invalid(422, `At least ${minReferences} different, well-lit photos are required (${usableCount} usable so far).${detail}`);
    }
    const results = [];
    for await (const photo of photos.find({ ...sharedQuery(req.event._id), state: 'ready' },
      { projection: { faces: 1 } })) {
      const faces = decryptJSON(photo.faces) || [];
      if (faces.some((face) => references.some((view) => pairedMatch(face, view)))) results.push(photo);
    }
    res.json({ tickets: await authorizePhotos(results, req.event._id, 'match'), message });
  });

router.get('/album/no-faces', guestLimit, requireInvite, requirePin, published, async (req, res) => {
  const query = { ...sharedQuery(req.event._id), state: 'empty' };
  if (req.query.after) query._id = { $gt: id(req.query.after) };
  const rows = await photos.find(query, { projection: { _id: 1 } }).sort({ _id: 1 }).limit(25).toArray();
  res.json({
    tickets: await authorizePhotos(rows.slice(0, 24), req.event._id, 'scenery'),
    next: rows.length > 24 ? rows[23]._id : null,
  });
});

router.post('/album/feedback', guestLimit, requireInvite, requirePin, published, async (req, res) => {
  const { ticket, answer } = req.body || {};
  if (typeof ticket !== 'string' || !/^[\w-]{32}$/.test(ticket) || !['yes', 'no'].includes(answer))
    throw invalid(400, 'Choose a feedback answer.');
  const grant = await grants.findOne({
    _id: ticket, event: req.event._id, kind: 'match', expires: { $gt: new Date() },
  });
  if (!grant || !await grantedPhoto(ticket)) throw invalid(404, 'This match is unavailable.');
  await feedback.updateOne({ _id: ticket }, {
    $setOnInsert: { event: grant.event, photo: grant.photo, answer, created: new Date() },
  }, { upsert: true });
  res.json({ saved: true });
});

router.get('/download/:ticket', async (req, res, next) => {
  const photo = await grantedPhoto(req.params.ticket);
  if (!photo) throw invalid(404, 'This photo is unavailable. Refresh your results.');
  if (req.query.save === '1') {
    res.attachment(`gatherframe-${photo._id}.jpg`);
    if (req.query.thumb !== '1') trackDownload(req, res, photo.event, { 'activity.files': 1 });
  }
  await streamPhoto(res, next, req.query.thumb === '1' ? photo.thumb : photo.image);
});

router.post('/download.zip', guestLimit, express.urlencoded({ extended: false, limit: '350kb' }), async (req, res, next) => {
  if (activeZipStreams >= maxZipStreams) {
    throw Object.assign(new Error('Too many downloads right now. Please try again in a few seconds.'), {
      status: 503,
      retryAfter: 5,
    });
  }
  const tickets = typeof req.body?.tickets === 'string'
    ? [...new Set(req.body.tickets.trim().split(/\s+/).filter(Boolean))]
    : [];
  if (!tickets.length || tickets.length > albumLimit || tickets.some((ticket) => !/^[\w-]{32}$/.test(ticket)))
    throw invalid(400, 'Choose valid photos.');
  activeZipStreams++;
  let released = false;
  const releaseZip = () => {
    if (released) return;
    released = true;
    activeZipStreams = Math.max(0, activeZipStreams - 1);
  };
  res.once('close', releaseZip);
  res.once('finish', releaseZip);
  try {
    const archive = new ZipFile();
    const availablePhotos = await grantedPhotos(tickets);
    const unavailable = tickets.length - availablePhotos.length;
    const available = availablePhotos.length;
    if (!available) throw invalid(404, 'These photos are unavailable. Refresh your gallery.');
    const included = new Map();
    for (const photo of availablePhotos) {
      if (res.destroyed) {
        archive.outputStream.destroy();
        return;
      }
      const { _id, image, event } = photo;
      const key = String(event);
      included.set(key, (included.get(key) || 0) + 1);
      archive.addReadStreamLazy(`gatherframe-${_id}.jpg`, { compress: false }, (callback) => {
        readFile(bucket, image)
          .then((raw) => callback(null, Readable.from(decryptBuffer(raw))))
          .catch((err) => callback(err));
      });
    }
    if (unavailable) archive.addBuffer(
      Buffer.from(`${unavailable} photos were unavailable. Refresh your gallery.\n`),
      'DOWNLOAD-NOTES.txt',
    );
    for (const [event, files] of included) {
      trackDownload(req, res, id(event), { 'activity.archives': 1, 'activity.zipPhotos': files });
    }
    res.attachment('gatherframe-photos.zip');
    archive.on('error', next);
    archive.outputStream.on('error', next);
    res.on('close', () => archive.outputStream.destroy());
    archive.outputStream.pipe(res);
    archive.end();
  } catch (error) {
    releaseZip();
    throw error;
  }
});

export default router;
