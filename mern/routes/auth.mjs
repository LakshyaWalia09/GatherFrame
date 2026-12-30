import { Router } from 'express';
import { hashPassword, hashToken, parseCookies, verifyPassword } from '../crypto.mjs';
import { events, sessions, users } from '../db.mjs';
import {
  SESSION_COOKIE,
  authLimit,
  checkOrigin,
  cookieBase,
  createSession,
  getSessionUser,
  invalid,
  safeUser,
} from '../middleware.mjs';

const allowRegistration = (process.env.ALLOW_REGISTRATION ?? 'true').toLowerCase() !== 'false';
const router = Router();

router.get('/me', async (req, res) => {
  const userCount = await users.countDocuments();
  const user = await getSessionUser(req);
  res.json({ needsSetup: userCount === 0, allowRegistration, user: user ? safeUser(user) : null });
});

router.post('/setup', authLimit, checkOrigin, async (req, res) => {
  if (await users.countDocuments() > 0) {
    throw invalid(403, 'Initial setup is already complete. Sign in instead.');
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 70) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid(400, 'Enter a valid email address.');
  if (!name) throw invalid(400, 'Enter your name.');
  if (password.length < 10) throw invalid(400, 'Use a password of at least 10 characters.');
  const doc = {
    email,
    name,
    role: 'admin',
    passwordHash: await hashPassword(password),
    created: new Date(),
  };
  let insertedId;
  try {
    ({ insertedId } = await users.insertOne(doc));
  } catch (error) {
    if (error.code === 11000) throw invalid(409, 'Initial setup is already complete. Sign in instead.');
    throw error;
  }
  // Assign any legacy unowned albums to the initial admin account.
  await events.updateMany({ owner: { $exists: false } }, { $set: { owner: insertedId } });
  await createSession(res, insertedId);
  res.status(201).json({ user: safeUser({ ...doc, _id: insertedId }) });
});

router.post('/register', authLimit, checkOrigin, async (req, res) => {
  if (!allowRegistration) {
    throw invalid(403, 'New host registration is disabled on this server.');
  }
  if (!await users.findOne({ role: 'admin' }, { projection: { _id: 1 } })) {
    throw invalid(409, 'Complete initial admin setup before registering hosts.');
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 70) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid(400, 'Enter a valid email address.');
  if (!name) throw invalid(400, 'Enter your name.');
  if (password.length < 10) throw invalid(400, 'Use a password of at least 10 characters.');
  const doc = {
    email,
    name,
    role: 'host',
    passwordHash: await hashPassword(password),
    created: new Date(),
  };
  try {
    const { insertedId } = await users.insertOne(doc);
    await createSession(res, insertedId);
    res.status(201).json({ user: safeUser({ ...doc, _id: insertedId }) });
  } catch (error) {
    if (error.code === 11000) throw invalid(409, 'An account with this email already exists.');
    throw error;
  }
});

router.post('/login', authLimit, checkOrigin, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await users.findOne({ email });
  if (!user || !await verifyPassword(password, user.passwordHash)) {
    throw invalid(401, 'Invalid email or password.');
  }
  await createSession(res, user._id);
  res.json({ user: safeUser(user) });
});

router.post('/logout', checkOrigin, async (req, res) => {
  const cookies = parseCookies(req.get('cookie'));
  const token = cookies[SESSION_COOKIE];
  if (token) await sessions.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(SESSION_COOKIE, cookieBase);
  res.json({ ok: true });
});

export default router;
