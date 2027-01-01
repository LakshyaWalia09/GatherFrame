import { createHash } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { rateLimit } from 'express-rate-limit';
import { decryptBuffer, hashToken, parseCookies, randomToken } from './crypto.mjs';
import { bucket, events, pinSessions, sessions, users } from './db.mjs';
import { envInt } from './env.mjs';
import { readFile } from './jobs.mjs';
import { normalizeEventTheme } from './theme.mjs';

export const MB = 1024 ** 2;
export const albumLimit = 5000;
export const SESSION_COOKIE = 'gf_session';
export const SESSION_TTL_MS = 7 * 86400_000;
export const PIN_TTL_MS = 24 * 3600_000;
export const isHttps = (process.env.PUBLIC_URL || '').startsWith('https://');
export const cookieBase = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  ...(isHttps ? { secure: true } : {}),
};

export const invalid = (status, message, extra = {}) => Object.assign(new Error(message), { status, extra });

export function id(value) {
  if (typeof value !== 'string' || !/^[0-9a-fA-F]{24}$/.test(value)) {
    throw invalid(404, 'Item unavailable.');
  }
  return new ObjectId(value);
}

export function safeUser(user) {
  return { _id: String(user._id), email: user.email, name: user.name, role: user.role };
}

export function sanitizeEvent(event) {
  const { pinHash, ...rest } = event;
  return {
    ...rest,
    hasPin: Boolean(pinHash),
    autoApprove: event.autoApprove !== false,
    theme: normalizeEventTheme(event.theme),
  };
}

export function pinCookieName(invite) {
  return 'gf_pin_' + createHash('sha256').update(invite).digest('hex').slice(0, 12);
}

export const sharedQuery = (event) => ({ event, shared: true, state: { $in: ['ready', 'empty'] } });

export function checkOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  const host = req.get('host');
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return res.status(403).json({ detail: 'Invalid request origin.' });
      }
    } catch {
      return res.status(403).json({ detail: 'Invalid request origin.' });
    }
  }
  next();
}

export async function createSession(res, userId) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  await sessions.insertOne({ tokenHash: hashToken(token), userId, expires, created: new Date() });
  res.cookie(SESSION_COOKIE, token, { ...cookieBase, maxAge: SESSION_TTL_MS });
}

export async function getSessionUser(req) {
  const cookies = parseCookies(req.get('cookie'));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = await sessions.findOne({ tokenHash: hashToken(token), expires: { $gt: new Date() } });
  if (!session) return null;
  return users.findOne({ _id: session.userId });
}

export async function requireAuth(req, res, next) {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ detail: 'Sign in to continue.' });
  req.user = user;
  next();
}

export async function requireEvent(req, res, next) {
  const event = await events.findOne({ _id: id(req.params.event), expires: { $gt: new Date() } });
  if (!event) throw invalid(404, 'Event unavailable.');
  if (req.user.role !== 'admin' && String(event.owner) !== String(req.user._id)) {
    throw invalid(403, 'You do not have access to this album.');
  }
  req.event = event;
  next();
}

export async function requireInvite(req, res, next) {
  req.event = await events.findOne({ invite: req.get('x-invite') || '', expires: { $gt: new Date() } });
  if (!req.event) throw invalid(404, 'This invitation has expired or is incorrect.');
  next();
}

export async function hasPinUnlock(req, event) {
  if (!event.pinHash) return true;
  const cookies = parseCookies(req.get('cookie'));
  const token = cookies[pinCookieName(event.invite)];
  if (!token) return false;
  const doc = await pinSessions.findOne({
    tokenHash: hashToken(token),
    event: event._id,
    expires: { $gt: new Date() },
  });
  return Boolean(doc);
}

export async function requirePin(req, res, next) {
  if (await hasPinUnlock(req, req.event)) return next();
  throw invalid(403, 'Enter the event PIN to unlock this album.', { pinRequired: true });
}

export function published(req, res, next) {
  if (!req.event.published) throw invalid(409, "The host hasn't published this album yet.");
  next();
}

export async function streamPhoto(res, next, file) {
  if (!file) throw invalid(404, 'Photo unavailable.');
  try {
    const raw = await readFile(bucket, file);
    const plain = decryptBuffer(raw);
    res.type('jpg').send(plain);
  } catch (error) {
    next(error);
  }
}

export const authLimit = rateLimit({
  windowMs: 60_000,
  limit: envInt('AUTH_RATE_LIMIT', 12, { min: 8 }),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { detail: 'Too many attempts. Please wait a minute and try again.' },
});

export const guestLimit = rateLimit({
  windowMs: 60_000,
  limit: envInt('GUEST_RATE_LIMIT', 300, { min: 30 }),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { detail: 'Please wait a minute before trying again.' },
});

export const matchLimit = rateLimit({
  windowMs: 60_000,
  limit: envInt('MATCH_RATE_LIMIT', 120, { min: 10 }),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { detail: 'Too many searches right now. Please wait a moment and try again.' },
});
