# Development & Deployment Guide

All the deeper details kept out of the main [README.md](README.md): architecture, models, configuration, local dev, testing, and production deployment.

---

## Prerequisites

- **Docker** and **Docker Compose** (easiest way to run the full stack)
- **Node.js 22+** and **Python 3.12** (only if editing frontend, backend, or vision code locally)
- **Hardware:** No GPU needed. A **4 vCPU / 8 GB RAM / 40+ GB SSD** CPU-only server handles ~500 guests and ~3,000 photos comfortably if you upload and index before sharing the QR code.

---

## How It Works (and Why These Models)

Single-model face search makes too many mistakes at crowded events (blur, side profiles, siblings, harsh stage lighting). GatherFrame keeps the Node API separate from a private Python ML service and requires **two independent models** to agree on every match:

| Step                 | What's Used                                                       | Why                                                                                                  |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Album detection**  | **YuNet** (`1600`/`640` + 4 overlapping 60% tiles for big photos) | Catches small background faces and faces sitting on tile edges (`min 22px`, NMS `0.79` / `0.4`).     |
| **Selfie detection** | **YuNet + dlib HOG** ensemble                                     | Enforces **exactly 1 face** (`≥ 85px` wide) so group selfies don't ruin search accuracy.             |
| **Primary match**    | **SFace** (128-d, cosine similarity `≥ 0.55`)                     | Fast and reliable; optionally runs on CUDA and falls back to CPU automatically.                      |
| **Secondary check**  | **dlib ResNet v1** (128-d, Euclidean distance `≤ 0.45²`)          | Independent architecture that filters out most false positives from SFace alone.                     |
| **Selfie quality**   | Rec. 709 center-70% luminance check (browser + server)            | Rejects dark (`mean < 65`), blown-out (`mean > 215` or `> 35%` clipped), or flat (`std < 24`) crops. |
| **Duplicates**       | `SHA-256` hash (browser + server)                                 | Stops the same photo from being uploaded twice even if renamed.                                      |

When indexing finishes, the background worker saves the compressed JPEG and a `600px` thumbnail (AES-256-GCM encrypted in GridFS) and **deletes the original** to keep disk usage down. Guest selfies are processed **in memory only** and never written to disk. ZIP downloads stream directly from GridFS with `yazl` (`compress: false`) and batch grant checks into 3 MongoDB queries.

---

## Project Structure

```text
├── frontend/src/           # React 19 UI (esbuild → web/react-app.js)
│   ├── main.jsx            # App shell, routing, invitation modal & theme state
│   ├── themes.js           # 5 presets, custom tokens, contrast check & GFT1. share codes
│   ├── ThemeStudio.jsx     # Preset picker, visual custom editor & share/import UI
│   ├── Guest.jsx           # Invite gate, PIN unlock, 3+ selfie flow
│   ├── GuestGallery.jsx    # Lazy-loaded results grid & lightbox nav
│   ├── ReferenceCrop.jsx   # Interactive cropper + live lighting check
│   ├── Host.jsx            # Session container & album dashboard
│   ├── AuthForm.jsx        # Admin setup, sign in & host registration
│   ├── AlbumView.jsx       # Uploads, sharing/PIN, theme pill, auto-approve, photo grid
│   ├── FaceReview.jsx      # Face-group review & guest feedback
│   └── ui.jsx              # Skeletons, spinners, dialog & scroll hooks
├── web/                    # Built static files served by Express (incl. theme-init.js)
├── mern/                   # Express 5 API + background worker
│   ├── server.mjs          # Entrypoint & middleware wiring
│   ├── db.mjs              # MongoDB connection, GridFS, indexes, key init
│   ├── env.mjs             # Fail-fast integer env var parser
│   ├── middleware.mjs      # Auth, PIN, CSRF, ownership & rate limits
│   ├── jobs.mjs            # Leased worker loop & FIFO inference queue
│   ├── crypto.mjs          # scrypt hashing & AES-256-GCM encryption
│   ├── theme.mjs           # Server theme validation & QR contrast/palette resolver
│   ├── qr.mjs              # Theme-matched custom event QR SVG generator
│   ├── routes/             # auth, events, face-review, guest
│   ├── *.test.mjs          # Node unit tests (crypto, face-review, config, theme, qr, share)
│   └── migrate-encrypt.mjs # One-shot legacy encryption migration
├── processor.py            # Private FastAPI vision service
├── vision.py / alternate.py / recovery.py  # YuNet + HOG + SFace + dlib ResNet
├── cuda_faces.py           # Optional CUDA execution provider for SFace
├── scripts/backup.sh       # Compressed MongoDB backup script
├── compose.yaml            # Default CPU-only stack (+ wifi/cuda overrides)
└── Caddyfile               # TLS, HSTS, security headers & upload limits
```

---

## Configuration

For local Docker runs you don't need a `.env` file at all. If `DATA_ENCRYPTION_KEY` isn't set, the `web` container generates one automatically on first startup, saves it to `/data/encryption.key` (inside the persistent `app-data` Docker volume), and prints it in the console so you can copy it.

To customize settings (especially for production), copy `.env.example` to `.env`:

```sh
cp .env.example .env
```

| Variable              | Default                 | What It Controls                                                              |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| `DATA_ENCRYPTION_KEY` | _(auto-generated)_      | 64-hex-char AES-256-GCM key. Auto-created in Docker if empty; set explicitly in production |
| `PUBLIC_URL`          | `http://localhost:8000` | Base URL encoded into QR codes; enables HSTS & `Secure` cookies on `https://` |
| `GATHERFRAME_PORT`    | `8000`                  | Host port mapped to container port `8000`                                     |
| `TRUST_PROXY`         | _(off)_                 | Set to `1` behind Caddy/Nginx/Cloudflare so rate limits use real client IPs   |
| `ALLOW_REGISTRATION`  | `true`                  | Set to `false` to disable new host account sign-ups                           |
| `JOB_CONCURRENCY`     | `1`                     | Parallel background indexing workers (`1`-`8`)                                |
| `INFER_CONCURRENCY`   | `2`                     | Max simultaneous inference calls to `vision`                                  |
| `MAX_INFER_QUEUE`     | `30`                    | Max queued match requests before fast-failing with `503` + `Retry-After`      |
| `MAX_ZIP_STREAMS`     | `16`                    | Max simultaneous ZIP downloads                                                |
| `AUTH_RATE_LIMIT`     | `12`                    | Auth requests per minute per IP (min `8`)                                     |
| `GUEST_RATE_LIMIT`    | `300`                   | Guest browsing/download requests per minute per IP (min `30`)                 |
| `MATCH_RATE_LIMIT`    | `120`                   | `POST /api/album/match` requests per minute per IP (min `10`)                 |

---

## Optional LAN Wi-Fi, CUDA & Production HTTPS

### LAN Wi-Fi / Optional CUDA
```sh
WIFI_IP=192.168.x.x docker compose -f compose.yaml -f compose.wifi.yaml -f compose.cuda.yaml up -d --build
```
CUDA only accelerates SFace embeddings (detection and dlib stay on CPU) and falls back cleanly if unavailable.

### Lock down host sign-ups after creating your admin account
Add `ALLOW_REGISTRATION=false` to `.env`, then restart `web`:
```sh
docker compose up -d --no-build web
```

### Reverse proxy with HTTPS
Use the included [Caddyfile](Caddyfile) with `DOMAIN=photos.example.com`, and set `PUBLIC_URL=https://photos.example.com` and `TRUST_PROXY=1` in `.env`.

---

## API Overview

- **Health:** `GET /api/health`
- **Auth:** `GET /api/auth/me`, `POST /api/auth/setup`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- **Host (session + owner check):** `GET/POST /api/events`, `GET/PATCH /api/events/:event` (incl. `published`, `autoApprove`, `pin`, `theme`), `/info`, `/qr` (theme-matched SVG), `/photos`, `/upload`, `/review`, `/face-review/*`
- **Guest (invite + optional PIN):** `GET /api/album` (returns event `theme`), `POST /api/album/unlock`, `POST /api/album/crop-preview`, `POST /api/album/match`, `GET /api/album/no-faces`, `POST /api/album/feedback`
- **Downloads (15-min grant tickets):** `GET /api/download/:ticket`, `POST /api/download.zip`

---

## Benchmarks

Measured against a real uploaded **521-photo** album (`483` with faces, `38` without faces, Event PIN enabled) after adding the bounded FIFO inference semaphore, `--limit-concurrency 64`, and batched `$in` ZIP grant queries:

| Scenario                                    | Before                              | After                                             |
| ------------------------------------------- | ----------------------------------- | ------------------------------------------------- |
| **3-photo match burst (`conc=5`)**          | `4 × 200`, **`1 × 503` (20% fail)** | **`5 × 200` (0% fail)** · wall `1.54 s`           |
| **3-photo match burst (`conc=10`)**         | `4 × 200`, **`6 × 503` (60% fail)** | **`10 × 200` (0% fail)** · wall `3.05 s`          |
| **3-photo match burst (`conc=30`)**         | _(dropped over cap)_                | **`30 × 200` (0% fail)** · wall `8.88 s`          |
| **Streaming ZIP (`15` photos, `31.47 MB`)** | `227 ms` (`138.5 MB/s`)             | **`172 ms` (`183.0 MB/s`)** _(peak `196.3 MB/s`)_ |
| **Thumbnails (`20` thumbs, `1.94 MB`)**     | `20 × 200` (`35 ms`)                | `20 × 200` (`48 ms`, `21 ms` avg)                 |
| **PIN gate check (no cookie)**              | _(no PIN)_                          | `3 × 403` (`2-3 ms`, blocked before `vision`)     |
| **`GET /api/album` (`conc=25`)**            | `25 × 200` (`17 ms`)                | `25 × 200` (`28 ms`, `12 ms` avg)                 |

---

## Building & Running Tests

```sh
# Rebuild the React bundle after editing frontend/src/
npm ci --prefix frontend
npm run build --prefix frontend

# Run Node unit tests (crypto, face review, config, themes, QR, share codes)
node --test mern/crypto.test.mjs mern/face-review.test.mjs mern/config.test.mjs mern/theme.test.mjs mern/qr.test.mjs mern/shared-themes.test.mjs

# Quick Python syntax check
python -m compileall -q processor.py vision.py alternate.py recovery.py cuda_faces.py fetch_models.py fetch_resnet.py
```

Note: `mern/Dockerfile` copies `web/react-app.js` and `web/theme-init.js` directly, so rebuild and commit `web/react-app.js` whenever you edit `frontend/src/`.

---

## Backups & Legacy Encryption Migration

```sh
# Backup MongoDB (store DATA_ENCRYPTION_KEY separately!)
./scripts/backup.sh

# Encrypt any older plaintext GridFS photos/embeddings (safe to re-run)
node mern/migrate-encrypt.mjs
```
