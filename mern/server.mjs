import express from 'express';
import { fileURLToPath } from 'node:url';
import { bucket, client, db, events, photos } from './db.mjs';
import { runJobs } from './jobs.mjs';
import { isHttps } from './middleware.mjs';
import authRouter from './routes/auth.mjs';
import eventsRouter from './routes/events.mjs';
import guestRouter from './routes/guest.mjs';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) {
  const proxy = process.env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(proxy) ? Number(proxy) : proxy === 'true');
}

app.use((req, res, next) => {
  res.set({
    'Cache-Control': req.path.startsWith('/api/') ? 'private, no-store' : 'no-cache',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    ...(isHttps ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  });
  next();
});
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', async (req, res) => {
  try {
    await db.command({ ping: 1 });
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);
app.use('/api', guestRouter);
app.use('/api', (req, res) => res.status(404).json({ detail: 'Route unavailable.' }));
app.use(express.static(fileURLToPath(new URL('../web/', import.meta.url)), { cacheControl: false }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || (error.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) console.error(error);
  if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
  res.status(status).json({
    detail: status >= 500 ? 'The request could not be completed.' : error.message,
    ...(error.extra || {}),
  });
});

const controller = new AbortController();
const server = app.listen(Number(process.env.PORT || 8000), process.env.BIND_HOST || '127.0.0.1');
const jobs = runJobs(photos, bucket, controller.signal, events);

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    controller.abort();
    server.close(async () => {
      await jobs;
      await client.close();
    });
    server.closeAllConnections?.();
  });
}
