import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const MAGIC = Buffer.from('GFENC1'); // 6 bytes
const IV_BYTES = 12;
const TAG_BYTES = 16;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LEN = 64;

let cachedKey = null;
let cachedRaw = null;

export function getEncryptionKey() {
  const raw = process.env.DATA_ENCRYPTION_KEY || '';
  if (cachedKey && cachedRaw === raw) return cachedKey;
  if (!/^[a-fA-F0-9]{64}$/.test(raw)) {
    throw new Error('Set DATA_ENCRYPTION_KEY to a 64-character hex string (32 random bytes).');
  }
  cachedRaw = raw;
  cachedKey = Buffer.from(raw, 'hex');
  return cachedKey;
}

export function initEncryptionKey() {
  if (process.env.DATA_ENCRYPTION_KEY) return getEncryptionKey();
  const keyFile = process.env.DATA_ENCRYPTION_KEY_FILE;
  if (!keyFile) return getEncryptionKey();

  if (existsSync(keyFile)) {
    process.env.DATA_ENCRYPTION_KEY = readFileSync(keyFile, 'utf8').trim();
    const key = getEncryptionKey();
    console.log(`Loaded DATA_ENCRYPTION_KEY from ${keyFile}.`);
    return key;
  }

  const generated = randomBytes(32).toString('hex');
  mkdirSync(dirname(keyFile), { recursive: true });
  try {
    writeFileSync(keyFile, generated + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    process.env.DATA_ENCRYPTION_KEY = readFileSync(keyFile, 'utf8').trim();
    return getEncryptionKey();
  }

  process.env.DATA_ENCRYPTION_KEY = generated;
  console.log([
    '',
    '====================================================================',
    `Generated a new DATA_ENCRYPTION_KEY (saved to ${keyFile}):`,
    '',
    `  ${generated}`,
    '',
    'Copy and save this key! Losing it makes encrypted photos unrecoverable.',
    'To use your own, set DATA_ENCRYPTION_KEY in .env and restart.',
    '====================================================================',
    '',
  ].join('\n'));
  return getEncryptionKey();
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(String(password), salt, KEY_LEN, SCRYPT_PARAMS);
  return `scrypt:${salt.toString('hex')}:${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || typeof password !== 'string') return false;
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const derived = Buffer.from(await scrypt(password, salt, expected.length, SCRYPT_PARAMS));
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export function encryptBuffer(plain) {
  const key = getEncryptionKey();
  const data = Buffer.isBuffer(plain) ? plain : Buffer.from(plain);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([MAGIC, iv, tag, ciphertext]);
}

export function isEncryptedBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length >= MAGIC.length + IV_BYTES + TAG_BYTES
    && buf.subarray(0, MAGIC.length).equals(MAGIC);
}

export function decryptBuffer(buf) {
  const data = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  if (!isEncryptedBuffer(data)) return data; // Legacy plaintext passthrough
  const key = getEncryptionKey();
  const ivStart = MAGIC.length;
  const tagStart = ivStart + IV_BYTES;
  const bodyStart = tagStart + TAG_BYTES;
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(ivStart, tagStart));
  decipher.setAuthTag(data.subarray(tagStart, bodyStart));
  return Buffer.concat([decipher.update(data.subarray(bodyStart)), decipher.final()]);
}

export function encryptJSON(value) {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    _enc: 'gf1',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: ciphertext.toString('base64'),
  };
}

export function decryptJSON(value) {
  if (!value || typeof value !== 'object' || value._enc !== 'gf1') return value; // Legacy passthrough
  const key = getEncryptionKey();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(value.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(value.tag, 'base64'));
  const plain = Buffer.concat([decipher.update(Buffer.from(value.data, 'base64')), decipher.final()]);
  return JSON.parse(plain.toString('utf8'));
}

export function parseCookies(header) {
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}
