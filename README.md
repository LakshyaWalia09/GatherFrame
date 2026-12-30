# GatherFrame

**Find your wedding and event photos in seconds, without scrolling through thousands of Google Drive files.**

At big events (especially weddings), photos end up scattered across photographers, WhatsApp groups, and massive folders. With GatherFrame, hosts upload the album once and share a QR code. Guests scan it, snap or pick **3+ well-lit selfies**, and download only the photos they're actually in, with no guest accounts required.

---

## Screenshots

Host side

<img width="1920" height="1080" alt="Untitled design 5" src="https://github.com/user-attachments/assets/cccb7b6a-4522-4f03-a408-158054809fba" />

Guest side

<img width="400" height="871" alt="Untitled design (1) (2)" src="https://github.com/user-attachments/assets/579c61f2-0761-4745-9c30-0d2443f74e48" />



---

## Built With

- **Frontend:** React 19, bundled into a single file with esbuild (`web/react-app.js`), plain CSS
- **API & Worker:** Node.js 24, Express 5, `yazl` (streaming ZIPs), `yauzl`, `qrcode`, `express-rate-limit`
- **Database & Storage:** MongoDB 7 + GridFS
- **Vision Service:** Python 3.12, FastAPI, OpenCV (`YuNet` + `SFace`), `dlib` (HOG + 5-point landmarks + ResNet v1)
- **Deployment:** Docker Compose, optional Caddy reverse proxy, optional NVIDIA CUDA for SFace

---

## Features

- **Simple guest flow:** Open an invite link or scan a QR code → crop 3+ different, well-lit selfies → consent check → browse matched photos with Prev/Next lightbox navigation, keyboard arrows, feedback reporting, and one-click ZIP downloads.
- **Host dashboard:** Email + password accounts (`admin` and `host` roles), single or ZIP uploads with live progress, background processing status, approval controls, QR/link sharing, optional Event PIN, face-group review, guest feedback, and album stats.
- **Privacy & security:** Guest selfies are processed **in memory only** and never written to disk. Photos, thumbnails, and face embeddings are **AES-256-GCM encrypted at rest**. Passwords and Event PINs use salted `scrypt` hashes, sessions use hashed `HttpOnly` cookies, and downloads use short-lived 15-minute grant tickets.
- **Built for real crowds:** Lazy-loaded galleries, shimmer skeletons, bounded FIFO inference queue, parallel indexing workers, batched ZIP authorization, and configurable rate limits for shared venue Wi-Fi.

---

## How It Works (and Why These Models)

Single-model face search makes too many mistakes at crowded events: blur, side profiles, siblings, and harsh stage lighting all cause false matches. GatherFrame keeps the Node API separate from a private Python ML service and requires **two independent models** to agree on every match:

| Step                 | What's Used                                                       | Why                                                                                                  |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Album detection**  | **YuNet** (`1600`/`640` + 4 overlapping 60% tiles for big photos) | Catches small background faces and faces sitting on tile edges (`min 22px`, NMS `0.79` / `0.4`).     |
| **Selfie detection** | **YuNet + dlib HOG** ensemble                                     | Enforces **exactly 1 face** (`≥ 85px` wide) so group selfies don't ruin search accuracy.             |
| **Primary match**    | **SFace** (128-d, cosine similarity `≥ 0.55`)                     | Fast and reliable; optionally runs on CUDA and falls back to CPU automatically.                      |
| **Secondary check**  | **dlib ResNet v1** (128-d, Euclidean distance `≤ 0.45²`)          | Independent architecture that filters out most false positives from SFace alone.                     |
| **Selfie quality**   | Rec. 709 center-70% luminance check (browser + server)            | Rejects dark (`mean < 65`), blown-out (`mean > 215` or `> 35%` clipped), or flat (`std < 24`) crops. |
| **Duplicates**       | `SHA-256` hash (browser + server)                                 | Stops the same photo from being uploaded twice even if renamed.                                      |

When indexing finishes, the background worker saves the compressed JPEG and a `600px` thumbnail (encrypted in GridFS) and **deletes the original** to keep disk usage reasonable. ZIP downloads stream directly from GridFS with `yazl` (`compress: false`) and batch grant checks into 3 MongoDB queries instead of `3 × photos`.

## Project Structure

```text
├── frontend/src/          # React 19 UI (esbuild → web/react-app.js)
│   ├── main.jsx           # App shell, routing, invitation modal
│   ├── Guest.jsx          # Invite gate, PIN unlock, 3+ selfie flow
│   ├── GuestGallery.jsx   # Lazy-loaded results grid & lightbox nav
│   ├── ReferenceCrop.jsx  # Interactive cropper + live lighting check
│   ├── Host.jsx           # Session container & album dashboard
│   ├── AuthForm.jsx       # Admin setup, sign in & host registration
│   ├── AlbumView.jsx      # Uploads, sharing/PIN, photo grid & preview
│   ├── FaceReview.jsx     # Face-group review & guest feedback
│   └── ui.jsx             # Skeletons, spinners, dialog & scroll hooks
├── mern/                  # Express 5 API + background worker
│   ├── server.mjs         # Lean entrypoint & middleware wiring
│   ├── db.mjs             # MongoDB connection, GridFS & indexes
│   ├── middleware.mjs     # Auth, PIN, CSRF, ownership & rate limits
│   ├── jobs.mjs           # Leased worker loop & FIFO inference queue
│   ├── crypto.mjs         # scrypt hashing & AES-256-GCM encryption
│   ├── routes/            # Modular route handlers (auth, events, face-review, guest)
│   └── migrate-encrypt.mjs# One-shot legacy encryption migration
├── processor.py           # Private FastAPI vision service
├── vision.py / alternate.py / recovery.py  # YuNet + HOG + SFace + dlib ResNet
├── scripts/backup.sh      # Compressed MongoDB backup script
├── compose.yaml           # CPU-only default stack (plus wifi/cuda overrides)
└── Caddyfile              # TLS, HSTS, security headers & upload limits
```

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

## Prerequisites

- **Docker** and **Docker Compose** (easiest way to run everything)
- **For local dev:** Node.js 22+ and Python 3.12 (only if modifying frontend or vision code)
- **Hardware:** No GPU needed! A **4 vCPU / 8 GB RAM / 40+ GB SSD** CPU-only server handles ~500 guests and ~3,000 photos comfortably if you upload and index before sharing the QR code.

---

## Getting Started

1. **Clone the repo and create your `.env`:**

   ```sh
   cp .env.example .env
   ```

2. **Generate an encryption key** and paste it into `DATA_ENCRYPTION_KEY` in `.env`:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   > Back this key up separately. Encrypted photos and embeddings cannot be recovered if you lose it.

3. **Start the stack (CPU-only):**

   ```sh
   docker compose up -d --build
   ```

4. **Create your admin account:**
   Open `http://localhost:8000/#host` and complete the one-time setup form. (After that, setup locks permanently.)

5. **Optional: lock down new host sign-ups:**
   Add `ALLOW_REGISTRATION=false` to `.env` and restart `web`:
   ```sh
   docker compose up -d --no-build web
   ```

### LAN Wi-Fi / Optional CUDA

```sh
WIFI_IP=192.168.x.x docker compose -f compose.yaml -f compose.wifi.yaml -f compose.cuda.yaml up -d --build
```

CUDA only accelerates SFace embeddings (detection and dlib stay on CPU) and falls back cleanly if unavailable.

---

## Configuration

See [`.env.example`](.env.example) for the full list. The ones you'll touch most:

| Variable              | Default                 | What It Controls                                                              |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| `DATA_ENCRYPTION_KEY` | _(required)_            | 64-hex-char AES-256-GCM key for photos, thumbnails & embeddings               |
| `PUBLIC_URL`          | `http://localhost:8000` | Base URL encoded into QR codes; enables HSTS & `Secure` cookies on `https://` |
| `TRUST_PROXY`         | _(off)_                 | Set to `1` behind Caddy/Nginx/Cloudflare so rate limits use real client IPs   |
| `ALLOW_REGISTRATION`  | `true`                  | Set to `false` to disable public host account sign-ups                        |
| `JOB_CONCURRENCY`     | `1`                     | Parallel background indexing workers (`1`-`8`)                                |
| `INFER_CONCURRENCY`   | `2`                     | Max simultaneous inference calls to `vision`                                  |
| `MAX_INFER_QUEUE`     | `30`                    | Max queued match requests before fast-failing with `503` + `Retry-After`      |
| `MAX_ZIP_STREAMS`     | `16`                    | Max simultaneous ZIP downloads                                                |
| `GUEST_RATE_LIMIT`    | `300`                   | Guest browsing/download requests per minute per IP                            |
| `MATCH_RATE_LIMIT`    | `120`                   | `POST /api/album/match` requests per minute per IP                            |

---

## API Overview

- **Health:** `GET /api/health`
- **Auth:** `GET /api/auth/me`, `POST /api/auth/setup`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- **Host (session + owner check):** `GET/POST /api/events`, `GET/PATCH /api/events/:event`, `/info`, `/qr`, `/photos`, `/upload`, `/review`, `/face-review/*`
- **Guest (invite + optional PIN):** `GET /api/album`, `POST /api/album/unlock`, `POST /api/album/crop-preview`, `POST /api/album/match`, `GET /api/album/no-faces`, `POST /api/album/feedback`
- **Downloads (15-min grant tickets):** `GET /api/download/:ticket`, `POST /api/download.zip`

---

## Tests & Development

```sh
# Rebuild the React bundle after editing frontend/src/
npm ci --prefix frontend
npm run build --prefix frontend

# Run Node unit tests (crypto, encryption, face review)
node --test mern/crypto.test.mjs mern/face-review.test.mjs

# Quick Python syntax check
python -m compileall -q processor.py vision.py alternate.py recovery.py cuda_faces.py fetch_models.py fetch_resnet.py
```

### Backups & Legacy Encryption Migration

```sh
# Backup MongoDB (store DATA_ENCRYPTION_KEY separately!)
./scripts/backup.sh

# Encrypt any older plaintext GridFS photos/embeddings (safe to re-run)
node mern/migrate-encrypt.mjs
```

---

## Security & Contributing

- Found a vulnerability? See [SECURITY.md](SECURITY.md) (please report privately).
- Want to contribute? Check out [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- Built by **Lakshya Walia**
- Homepage photo by Samuel Peter on [Pexels](https://www.pexels.com/photo/people-at-a-social-gathering-in-a-park-16934845/)

## License

Licensed under the [MIT License](LICENSE).
