# Security Policy

## Reporting a Vulnerability

Please report security issues privately rather than opening a public GitHub issue. Contact the maintainer via GitHub or LinkedIn (linked in the app credits) with steps to reproduce and affected endpoints.

## Security Model

- **Authentication:** Email + password accounts hashed with salted `scrypt` (`N=16384, r=8, p=1`) and verified with `crypto.timingSafeEqual`. Sessions are stored as SHA-256 hashes in MongoDB with a 7-day TTL and sent in `HttpOnly; SameSite=Lax` cookies (`Secure` on `https://`).
- **Authorization:** Host routes require a valid session, CSRF `Origin` match on mutations, and album ownership (`event.owner === user._id` or `admin`).
- **Guest Access:** Requires a 24-character random invite token plus an optional host-set Event PIN (stored as a salted `scrypt` hash). Downloads use random 24-byte grant tickets that expire after 15 minutes.
- **Encryption at Rest:** Photos, thumbnails, and face embeddings are encrypted with AES-256-GCM (`DATA_ENCRYPTION_KEY`). Guest reference selfies are processed strictly in memory and never written to disk.
- **Theme & QR Safety:** Event themes saved on the server and imported `GFT1.` share codes/links are strictly validated against allow-listed style enums and 6-digit hex colors (no arbitrary CSS stored or applied). Generated QR SVGs escape event titles and scope `<defs>` IDs per card, and initial theme hydration runs from `web/theme-init.js` without inline scripts.
- **Network Isolation:** MongoDB and the FastAPI `vision` service run only on the internal Docker network with no published ports.

## Production Checklist

1. Generate a unique `DATA_ENCRYPTION_KEY` and back it up separately from database dumps. Losing this key makes encrypted photos permanently unrecoverable.
2. Set `ALLOW_REGISTRATION=false` once host accounts are created if the instance is private.
3. Put the app behind TLS (`Caddyfile` or Cloudflare) with `TRUST_PROXY=1` and `PUBLIC_URL=https://...`.
4. Restrict origin ports `80/443` to your proxy/CDN IPs and keep `MAX_INFER_QUEUE` and `MAX_ZIP_STREAMS` enabled.
