import { Router } from 'express';
import multer from 'multer';
import yauzl from 'yauzl';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { basename } from 'node:path';
import { Readable } from 'node:stream';
import { encryptBuffer, hashPassword } from '../crypto.mjs';
import { bucket, events, photos, pinSessions, statsCollections } from '../db.mjs';
import { eventStats } from '../event-stats.mjs';
import { saveFile } from '../jobs.mjs';
import { qrFilenameSlug, renderEventQrSvg } from '../qr.mjs';
import { DEFAULT_EVENT_THEME, normalizeEventTheme, validateEventTheme } from '../theme.mjs';
import {
  MB,
  albumLimit,
  checkOrigin,
  id,
  invalid,
  requireAuth,
  requireEvent,
  sanitizeEvent,
  streamPhoto,
} from '../middleware.mjs';
import faceReviewRouter from './face-review.mjs';

const router = Router();
router.use(checkOrigin, requireAuth);

const photoProjection = { name: 1, state: 1, error: 1, shared: 1 };
const upload = multer({ dest: '/tmp', limits: { files: 1, fileSize: 2 * 1024 * MB, fields: 0 } });
const extensions = /\.(jpe?g|jfif|png|webp|heic|heif|hif|avif|tiff?|bmp|gif|jp2|j2k|mpo)$/i;

async function readStreamToBuffer(source) {
  const chunks = [];
  for await (const chunk of source) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function addPhoto(source, event, name) {
  const plain = await readStreamToBuffer(source);
  const digest = createHash('sha256').update(plain).digest('hex');
  const encrypted = encryptBuffer(plain);
  const original = await saveFile(bucket, Readable.from(encrypted), name);
  try {
    await photos.insertOne({
      event, original, name, digest,
      state: 'queued', shared: null, attempts: 0,
    });
  } catch (error) {
    await bucket.delete(original).catch(console.error);
    throw error;
  }
}

async function addZip(path, event, existingCount) {
  const archive = await yauzl.openPromise(path, { lazyEntries: true, validateEntrySizes: true });
  let added = 0;
  const skipped = [];
  let bytes = 0;
  try {
    if (existingCount + archive.entryCount > albumLimit) throw invalid(413, 'Split the ZIP into smaller albums.');
    for await (const entry of archive.eachEntry()) {
      const name = basename(entry.fileName);
      if (!name || entry.fileName.endsWith('/') || entry.fileName.startsWith('__MACOSX/')) continue;
      bytes += entry.uncompressedSize;
      if (bytes > 12 * 1024 * MB) throw invalid(413, 'The ZIP exceeds the uncompressed size limit.');
      if (!extensions.test(name) || entry.uncompressedSize > 32 * MB || (entry.generalPurposeBitFlag & 1)) {
        skipped.push(name);
        continue;
      }
      await addPhoto(await archive.openReadStreamPromise(entry), event, name);
      added++;
    }
    return { added, skipped };
  } finally { archive.close(); }
}

router.get('/', async (req, res) => {
  const filter = req.user.role === 'admin'
    ? { expires: { $gt: new Date() } }
    : { owner: req.user._id, expires: { $gt: new Date() } };
  const albums = await events.find(filter).sort({ _id: -1 }).toArray();
  const withStats = await eventStats(albums, statsCollections);
  res.json(withStats.map(sanitizeEvent));
});

router.post('/', async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title || title.length > 70) throw invalid(400, 'Enter an event name of up to 70 characters.');
  const theme = 'theme' in (req.body || {}) ? validateEventTheme(req.body.theme) : { ...DEFAULT_EVENT_THEME };
  const event = {
    title,
    owner: req.user._id,
    invite: randomBytes(18).toString('base64url'),
    published: false,
    autoApprove: true,
    theme,
    expires: new Date(Date.now() + 30 * 86400_000),
  };
  await events.insertOne(event);
  res.status(201).json(sanitizeEvent(event));
});

router.get('/:event/info', requireEvent, async (req, res) => {
  const [info] = await eventStats([req.event], statsCollections);
  res.json(sanitizeEvent(info));
});

router.get('/:event/qr', requireEvent, async (req, res) => {
  const url = new URL('/#/' + req.event.invite, process.env.PUBLIC_URL || 'http://localhost:8000');
  const svg = renderEventQrSvg({
    url: url.toString(),
    title: req.event.title,
    hasPin: Boolean(req.event.pinHash),
    theme: req.event.theme,
  });
  res.setHeader('Cache-Control', 'no-store');
  if (req.query.download === '1') {
    const filename = `${qrFilenameSlug(req.event.title)}-qr.svg`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.type('image/svg+xml').send(svg);
});

async function approvePending(eventId) {
  const blocked = await photos.distinct('digest', { event: eventId, shared: false });
  const review = await photos.updateMany({
    event: eventId, state: { $in: ['ready', 'empty'] }, shared: null, digest: { $nin: blocked },
  }, { $set: { shared: true } });
  return review.modifiedCount;
}

router.patch('/:event', requireEvent, async (req, res) => {
  const updates = {};
  const unsets = {};
  if ('published' in (req.body || {})) {
    if (typeof req.body.published !== 'boolean') throw invalid(400, 'Choose a publication state.');
    updates.published = req.body.published;
  }
  if ('autoApprove' in (req.body || {})) {
    if (typeof req.body.autoApprove !== 'boolean') throw invalid(400, 'Choose an auto-approve state.');
    updates.autoApprove = req.body.autoApprove;
  }
  if ('theme' in (req.body || {})) {
    updates.theme = validateEventTheme(req.body.theme);
  }
  if ('pin' in (req.body || {})) {
    const raw = req.body.pin;
    if (raw === null || raw === '') {
      unsets.pinHash = '';
      await pinSessions.deleteMany({ event: req.event._id });
    } else if (typeof raw === 'string' && /^[\w-]{4,12}$/.test(raw.trim())) {
      updates.pinHash = await hashPassword(raw.trim());
      await pinSessions.deleteMany({ event: req.event._id });
    } else {
      throw invalid(400, 'Use a PIN of 4 to 12 letters or digits (or clear it to disable).');
    }
  }
  if (!Object.keys(updates).length && !Object.keys(unsets).length) {
    throw invalid(400, 'Provide an album setting to update.');
  }
  const op = {};
  if (Object.keys(updates).length) op.$set = updates;
  if (Object.keys(unsets).length) op.$unset = unsets;
  await events.updateOne({ _id: req.event._id }, op);
  if (updates.autoApprove === true) await approvePending(req.event._id);
  const updated = await events.findOne({ _id: req.event._id });
  res.json({
    published: updated.published,
    hasPin: Boolean(updated.pinHash),
    autoApprove: updated.autoApprove !== false,
    theme: normalizeEventTheme(updated.theme),
  });
});

router.get('/:event/photos', requireEvent, async (req, res) => {
  const query = { event: req.event._id };
  if (req.query.after) query._id = { $gt: id(req.query.after) };
  const page = await photos.find(query, { projection: photoProjection }).sort({ _id: 1 }).limit(49).toArray();
  const count = await photos.countDocuments({ event: req.event._id });
  res.json({ photos: page.slice(0, 48), next: page.length > 48 ? page[47]._id : null, count });
});

router.patch('/:event/photos/:photo', requireEvent, async (req, res) => {
  if (typeof req.body?.shared !== 'boolean') throw invalid(400, 'Choose whether to share the photo.');
  const selected = await photos.findOne({
    event: req.event._id, _id: id(req.params.photo), state: { $in: ['ready', 'empty'] },
  });
  if (!selected) throw invalid(404, 'This photo is unavailable for review.');
  await photos.updateMany({
    event: req.event._id, ...(selected.digest ? { digest: selected.digest } : { _id: selected._id }),
  }, { $set: { shared: req.body.shared } });
  res.json({ shared: req.body.shared });
});

router.post('/:event/review', requireEvent, async (req, res) => {
  const approved = await approvePending(req.event._id);
  res.json({ approved });
});

router.get('/:event/photos/:photo', requireEvent, async (req, res, next) => {
  const photo = await photos.findOne({ _id: id(req.params.photo), event: req.event._id });
  await streamPhoto(res, next, req.query.full === '1' ? photo?.image : photo?.thumb);
});

router.post('/:event/upload', requireEvent, upload.single('file'), async (req, res) => {
  if (!req.file) throw invalid(400, 'Choose a photo or ZIP.');
  try {
    const existingCount = await photos.countDocuments({ event: req.event._id });
    if (existingCount >= albumLimit) {
      throw invalid(413, `This album has reached the ${albumLimit}-photo limit.`);
    }
    const name = basename(req.file.originalname).slice(-200);
    if (/\.zip$/i.test(name)) return res.status(202).json(await addZip(req.file.path, req.event._id, existingCount));
    if (req.file.size > 32 * MB) throw invalid(413, 'Photo exceeds 32 MiB.');
    await addPhoto(createReadStream(req.file.path), req.event._id, name);
    res.status(202).json({ added: 1, skipped: [] });
  } finally { await unlink(req.file.path).catch(console.error); }
});

router.use('/:event/face-review', requireEvent, faceReviewRouter);

export default router;
