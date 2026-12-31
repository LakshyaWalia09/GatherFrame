# GatherFrame

Upload your event or wedding photos once, share a QR code, and let guests find **only the photos they're in** using 3+ selfies, with no guest accounts and no scrolling through huge Drive folders.

---

## Screenshots

Host side

<img width="1920" height="1080" alt="Host dashboard" src="https://github.com/user-attachments/assets/cccb7b6a-4522-4f03-a408-158054809fba" />

Guest side

<img width="400" height="871" alt="Guest selfie search" src="https://github.com/user-attachments/assets/579c61f2-0761-4745-9c30-0d2443f74e48" />

---

## Run It (One Command)

Make sure [Docker](https://docs.docker.com/get-docker/) is installed and running.

```sh
git clone https://github.com/LakshyaWalia09/GatherFrame.git
cd GatherFrame
docker compose up --build
```

That's it, no `.env` file needed!

- First build downloads the face models and packages (takes a few minutes once; cached after that).
- On first startup, GatherFrame **automatically generates an encryption key**, saves it in a Docker volume, and **prints it in the terminal** so you can copy and back it up.
  > Want it running in the background? Use `docker compose up -d --build`, then run `docker compose logs web` to see your generated key.
  > Keep a copy of that key. Encrypted photos can't be recovered if you lose it.

---

## How to Use

### As a Host
1. Open **`http://localhost:8000/#host`**.
2. Create your admin account (first-time setup locks permanently after this).
3. Create an event album and upload photos (single images or a `.zip`).
4. Wait for processing to finish, review/approve photos if needed (auto-approve is on by default), and click **Publish**.
5. Share the invite link or download the QR code (optionally add an Event PIN).

### As a Guest
1. Open the invite link or scan the QR code.
2. Enter the Event PIN if the host set one.
3. Upload or take **3+ different, well-lit selfies** and crop around your face.
4. Check the consent box and run the search.
5. Browse your matches and download them individually or as one ZIP.

---

## Tech Stack

- **Frontend:** React 19 (bundled with `esbuild`) + plain CSS
- **Backend:** Node.js 24, Express 5, MongoDB 7 (GridFS)
- **Face Search:** Python 3.12, FastAPI, OpenCV (`YuNet` + `SFace`), `dlib` (`HOG` + `ResNet v1`)
- **Security:** AES-256-GCM encryption at rest, `scrypt` password/PIN hashes, in-memory selfie processing

---

## More Docs

- **[DEVELOPMENT.md](DEVELOPMENT.md)**: How the models work, project structure, benchmarks, `.env` options, LAN Wi-Fi / CUDA / HTTPS, tests, and backups
- **[CONTRIBUTING.md](CONTRIBUTING.md)**: How to contribute
- **[SECURITY.md](SECURITY.md)**: Security model & reporting bugs

---

## Credits

- Built by **Lakshya Walia**
- Homepage photo by Samuel Peter on [Pexels](https://www.pexels.com/photo/people-at-a-social-gathering-in-a-park-16934845/)

## License

Licensed under the [MIT License](LICENSE).
