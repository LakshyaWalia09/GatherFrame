import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { initEncryptionKey } from './crypto.mjs';
import { envInt } from './env.mjs';

const execFileAsync = promisify(execFile);
const MERN = fileURLToPath(new URL('.', import.meta.url));
const VALID_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

async function runNode(code, env = {}) {
  const { stdout } = await execFileAsync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: MERN,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
    encoding: 'utf8',
  });
  return stdout;
}

test('envInt falls back on unset or blank values and clamps valid integers', () => {
  const name = 'TEST_ENV_INT_TMP';
  const prev = process.env[name];
  try {
    delete process.env[name];
    assert.equal(envInt(name, 12, { min: 8 }), 12);

    process.env[name] = '';
    assert.equal(envInt(name, 12, { min: 8 }), 12);

    process.env[name] = '   ';
    assert.equal(envInt(name, 12, { min: 8 }), 12);

    process.env[name] = ' 24 ';
    assert.equal(envInt(name, 12, { min: 8 }), 24);

    process.env[name] = '0';
    assert.equal(envInt(name, 12, { min: 8 }), 8);

    process.env[name] = '-5';
    assert.equal(envInt(name, 12, { min: 1 }), 1);

    process.env[name] = '99';
    assert.equal(envInt(name, 1, { min: 1, max: 8 }), 8);
  } finally {
    if (prev === undefined) delete process.env[name];
    else process.env[name] = prev;
  }
});

test('envInt throws on non-integer, float, NaN, Infinity, scientific, hex, and unsafe values', () => {
  const name = 'TEST_ENV_INT_BAD';
  const prev = process.env[name];
  try {
    for (const bad of ['abc', '12req', '1.5', 'NaN', 'Infinity', '-Infinity', '1e3', '0x10', '99999999999999999999']) {
      process.env[name] = bad;
      assert.throws(() => envInt(name, 1, { min: 1 }), /Invalid integer for TEST_ENV_INT_BAD/, `Expected throw for ${bad}`);
    }
  } finally {
    if (prev === undefined) delete process.env[name];
    else process.env[name] = prev;
  }
});

test('jobs.mjs fails fast on invalid INFER_CONCURRENCY, MAX_INFER_QUEUE, and JOB_CONCURRENCY', async () => {
  await assert.rejects(
    () => runNode(`import './jobs.mjs';`, { DATA_ENCRYPTION_KEY: VALID_KEY, INFER_CONCURRENCY: 'abc' }),
    /Invalid integer for INFER_CONCURRENCY/,
  );
  await assert.rejects(
    () => runNode(`import './jobs.mjs';`, { DATA_ENCRYPTION_KEY: VALID_KEY, MAX_INFER_QUEUE: '1.5' }),
    /Invalid integer for MAX_INFER_QUEUE/,
  );
  await assert.rejects(
    () => runNode(
      `import { runJobs } from './jobs.mjs';
       await runJobs({}, {}, new AbortController().signal, {});`,
      { DATA_ENCRYPTION_KEY: VALID_KEY, JOB_CONCURRENCY: 'abc' },
    ),
    /Invalid integer for JOB_CONCURRENCY/,
  );
});

test('infer() fast-fails local queue overflow with 503 + Retry-After=5 without retrying', async () => {
  let requests = 0;
  const server = createServer((req, res) => {
    requests++;
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    }, 80);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const out = await runNode(
      `import { infer } from './jobs.mjs';
       const results = await Promise.allSettled([1, 2, 3].map(() => infer('/process', Buffer.from('x'))));
       console.log(JSON.stringify(results.map((r) => r.status === 'fulfilled'
         ? { status: 'ok' }
         : { status: 'err', code: r.reason.status, retryAfter: r.reason.retryAfter })));`,
      { DATA_ENCRYPTION_KEY: VALID_KEY, VISION_URL: `http://127.0.0.1:${port}`, INFER_CONCURRENCY: '1', MAX_INFER_QUEUE: '1' },
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.filter((r) => r.status === 'ok').length, 2);
    assert.equal(parsed.filter((r) => r.status === 'err' && r.code === 503 && r.retryAfter === 5).length, 1);
    assert.equal(requests, 2);
  } finally {
    server.close();
  }
});

test('infer() still retries upstream 503 once', async () => {
  let requests = 0;
  const server = createServer((req, res) => {
    requests++;
    if (requests === 1) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ detail: 'busy' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const out = await runNode(
      `import { infer } from './jobs.mjs';
       console.log(JSON.stringify(await infer('/process', Buffer.from('x'))));`,
      { DATA_ENCRYPTION_KEY: VALID_KEY, VISION_URL: `http://127.0.0.1:${port}` },
    );
    assert.deepEqual(JSON.parse(out), { ok: true });
    assert.equal(requests, 2);
  } finally {
    server.close();
  }
});

test('initEncryptionKey auto-generates, persists, and prints key when DATA_ENCRYPTION_KEY_FILE is set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gf-key-test-'));
  const keyFile = join(dir, 'nested', 'encryption.key');
  const prevKey = process.env.DATA_ENCRYPTION_KEY;
  const prevFile = process.env.DATA_ENCRYPTION_KEY_FILE;
  const logs = [];
  const origLog = console.log;
  console.log = (...args) => logs.push(args.join(' '));
  try {
    delete process.env.DATA_ENCRYPTION_KEY;
    process.env.DATA_ENCRYPTION_KEY_FILE = keyFile;

    const first = initEncryptionKey();
    assert.equal(first.length, 32);
    assert.equal(existsSync(keyFile), true);
    assert.equal(statSync(keyFile).mode & 0o777, 0o600);
    const saved = readFileSync(keyFile, 'utf8').trim();
    assert.match(saved, /^[a-f0-9]{64}$/);
    assert.equal(logs.some((line) => line.includes(saved)), true);

    // Second call reuses the saved key without regenerating.
    delete process.env.DATA_ENCRYPTION_KEY;
    logs.length = 0;
    const second = initEncryptionKey();
    assert.deepEqual(second, first);
    assert.equal(readFileSync(keyFile, 'utf8').trim(), saved);
    assert.equal(logs.some((line) => line.includes('Loaded DATA_ENCRYPTION_KEY')), true);

    // Explicit valid env var takes precedence over file.
    process.env.DATA_ENCRYPTION_KEY = VALID_KEY;
    assert.equal(initEncryptionKey().toString('hex'), VALID_KEY);

    // Explicit invalid env var still fails fast.
    process.env.DATA_ENCRYPTION_KEY = 'not-a-valid-key';
    assert.throws(() => initEncryptionKey(), /DATA_ENCRYPTION_KEY/);

    // Corrupt key file fails fast when env var is unset.
    delete process.env.DATA_ENCRYPTION_KEY;
    writeFileSync(keyFile, 'corrupt\n', 'utf8');
    assert.throws(() => initEncryptionKey(), /DATA_ENCRYPTION_KEY/);

    // Missing both env var and key file fails fast.
    delete process.env.DATA_ENCRYPTION_KEY_FILE;
    assert.throws(() => initEncryptionKey(), /DATA_ENCRYPTION_KEY/);
  } finally {
    console.log = origLog;
    if (prevKey === undefined) delete process.env.DATA_ENCRYPTION_KEY;
    else process.env.DATA_ENCRYPTION_KEY = prevKey;
    if (prevFile === undefined) delete process.env.DATA_ENCRYPTION_KEY_FILE;
    else process.env.DATA_ENCRYPTION_KEY_FILE = prevFile;
    rmSync(dir, { recursive: true, force: true });
  }
});
