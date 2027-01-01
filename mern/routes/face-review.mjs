import { Router } from 'express';
import { decryptJSON } from '../crypto.mjs';
import { feedback, photos, reviews } from '../db.mjs';
import { buildGroups, decide, nextPair } from '../face-review.mjs';
import { id, invalid } from '../middleware.mjs';

const router = Router({ mergeParams: true });

async function reviewState(event) {
  return await reviews.findOne({ _id: event }) || { _id: event, version: 0, groups: [], decisions: {} };
}

async function saveReview(previous, next) {
  const result = await reviews.updateOne({
    _id: previous._id, version: previous.version,
  }, {
    $set: { groups: next.groups, decisions: next.decisions }, $inc: { version: 1 },
  }, { upsert: previous.version === 0 }).catch(error => {
    if (error.code !== 11000) throw error;
    return null;
  });
  if (!result || !result.matchedCount && !result.upsertedCount)
    throw invalid(409, 'Review changed. Refresh it and try again.');
}

function versionMatches(req, state) {
  if (req.body?.version !== state.version)
    throw invalid(409, 'Review changed. Refresh it and try again.');
}

async function indexedFaces(event) {
  const rows = await photos.find({ event, state: 'ready' }, { projection: { faces: 1 } }).sort({ _id: 1 }).toArray();
  return rows.map((photo) => ({ ...photo, faces: decryptJSON(photo.faces) || [] }));
}

router.get('/', async (req, res) => {
  const state = await reviewState(req.event._id);
  const indexed = await indexedFaces(req.event._id);
  const byPhoto = new Map(indexed.map(photo => [String(photo._id), photo.faces]));
  const groups = state.groups.map(group => ({
    ...group, members: group.members.filter(member => byPhoto.get(member.photo)?.[member.index]),
  })).filter(group => group.members.length);
  const comparison = await nextPair({ ...state, groups }, indexed);
  const summary = groups.map(group => ({
    id: group.id, name: group.name, count: new Set(group.members.map(member => member.photo)).size,
    sample: { ...group.members[0], bounds: byPhoto.get(group.members[0].photo)?.[group.members[0].index]?.[2] },
  }));
  const votes = await feedback.aggregate([
    { $match: { event: req.event._id } },
    { $group: {
      _id: '$photo', confirmed: { $sum: { $cond: [{ $eq: ['$answer', 'yes'] }, 1, 0] } },
      flagged: { $sum: { $cond: [{ $eq: ['$answer', 'no'] }, 1, 0] } },
    } },
    { $sort: { flagged: -1, _id: -1 } }, { $limit: 100 },
  ]).toArray();
  res.json({ version: state.version, groups: summary, comparison, feedback: votes });
});

router.post('/scan', async (req, res) => {
  const state = await reviewState(req.event._id);
  const next = structuredClone({ groups: state.groups, decisions: state.decisions });
  await buildGroups(next, await indexedFaces(req.event._id));
  await saveReview(state, next);
  res.json({ groups: next.groups.length });
});

router.post('/compare', async (req, res) => {
  const state = await reviewState(req.event._id);
  versionMatches(req, state);
  const { first, second, answer } = req.body || {};
  const left = state.groups.find(group => group.id === first);
  const right = state.groups.find(group => group.id === second);
  if (!['same', 'different', 'skip'].includes(answer)) throw invalid(400, 'Choose an answer.');
  if (!decide(state, left, right, answer))
    throw invalid(409, "These groups can't be combined. They share a photo or were marked as different.");
  await saveReview(state, state);
  res.json({ saved: true });
});

router.patch('/groups/:group', async (req, res) => {
  const state = await reviewState(req.event._id);
  versionMatches(req, state);
  const group = state.groups.find(item => item.id === req.params.group);
  if (!group) throw invalid(404, 'This face group is unavailable.');
  if (typeof req.body?.name !== 'string' || req.body.name.length > 70)
    throw invalid(400, 'Use a name up to 70 characters.');
  group.name = req.body.name.trim();
  await saveReview(state, state);
  res.json({ saved: true });
});

router.get('/photos/:photo', async (req, res) => {
  const photo = await photos.findOne({ event: req.event._id, _id: id(req.params.photo) },
    { projection: { _id: 1 } });
  if (!photo) throw invalid(404, 'Photo unavailable.');
  const state = await reviewState(req.event._id);
  const groups = state.groups.filter(group => group.members.some(member => member.photo === req.params.photo));
  res.json(groups.map(group => ({ id: group.id, name: group.name })));
});

router.get('/groups/:group', async (req, res) => {
  const state = await reviewState(req.event._id);
  const group = state.groups.find(item => item.id === req.params.group);
  if (!group) throw invalid(404, 'This face group is unavailable.');
  const members = await photos.find({
    event: req.event._id, _id: { $in: group.members.map(member => id(member.photo)) },
  }, { projection: { name: 1, shared: 1 } }).sort({ _id: 1 }).toArray();
  res.json(members);
});

export default router;
