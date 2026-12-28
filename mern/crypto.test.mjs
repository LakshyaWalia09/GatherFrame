import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptBuffer,
  decryptJSON,
  encryptBuffer,
  encryptJSON,
  hashPassword,
  isEncryptedBuffer,
  parseCookies,
  verifyPassword,
} from './crypto.mjs';

process.env.DATA_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

test('password hashing verifies matching password and rejects wrong one', async () => {
  const hashed = await hashPassword('CorrectHorseBatteryStaple!');
  assert.ok(hashed.startsWith('scrypt:'));
  assert.equal(await verifyPassword('CorrectHorseBatteryStaple!', hashed), true);
  assert.equal(await verifyPassword('wrong-password', hashed), false);
});

test('encryptBuffer / decryptBuffer round-trips binary data and detects tampering', () => {
  const original = Buffer.from('jpeg-image-bytes-sample-1234567890');
  const encrypted = encryptBuffer(original);
  assert.equal(isEncryptedBuffer(encrypted), true);
  assert.notEqual(encrypted.includes(original), true);
  assert.deepEqual(decryptBuffer(encrypted), original);

  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 0xff;
  assert.throws(() => decryptBuffer(tampered));
});

test('decryptBuffer passes through legacy unencrypted buffers', () => {
  const legacy = Buffer.from('plain-legacy-image');
  assert.equal(isEncryptedBuffer(legacy), false);
  assert.deepEqual(decryptBuffer(legacy), legacy);
});

test('encryptJSON / decryptJSON round-trips face vectors and passes through legacy arrays', () => {
  const faces = [[[0.1, 0.2], [0.3, 0.4], [0.1, 0.1, 0.5, 0.5]]];
  const encrypted = encryptJSON(faces);
  assert.equal(encrypted._enc, 'gf1');
  assert.deepEqual(decryptJSON(encrypted), faces);
  assert.deepEqual(decryptJSON(faces), faces);
});

test('parseCookies parses standard Cookie headers', () => {
  const cookies = parseCookies('gf_session=abc123; gf_pin_xyz=val%201');
  assert.equal(cookies.gf_session, 'abc123');
  assert.equal(cookies.gf_pin_xyz, 'val 1');
});
