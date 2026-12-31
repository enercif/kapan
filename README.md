<div align="center">
  <img src="./src/lib/assets/logo.png" alt="Kapan" width="120" />
  <h1>kapan</h1>
  <p>[kaˈpan] <b>noun, turk.</b></p>
  <p>a trap that automatically catches free games before they disappear.</p>
</div>

---

## What is kapan?

**kapan** is a self-hosted web app that hunts for free games so you don't have to. It checks Steam and Epic Games for limited-time 100% discount offers and automatically redeems them to your account. All on a configurable schedule, running silently in the background via Docker.

- Firefox ESR runs the Kapan extension on a virtual desktop with Openbox
- Cron-based scheduling per store
- Push notifications via multiple providers when games are claimed
- Full history log of every redemption attempt
- Zero external dependencies beyond Docker

## Getting Started

### Prerequisites

- Docker
- Docker Compose

### Running

The image is published to `ghcr.io/enercif/kapan` for `linux/amd64` and `linux/arm64` - no clone needed.

1. Generate an encryption key

   macOS / Linux

   ```bash
   openssl rand -hex 32
   ```

   Windows PowerShell

   ```powershell
   -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) })
   ```

2. Start the container - one command, env and volume included (replace the key):

   ```bash
   docker run -d --name kapan --restart unless-stopped \
     -p 3000:3000 -p 127.0.0.1:6080:6080 \
     -e ENCRYPTION_KEY=<your-key> \
     -e ORIGIN=http://localhost:3000 \
     -e TZ=<your-zimezone> \
     -v kapan-data:/app/.data \
     ghcr.io/enercif/kapan:latest
   ```

3. Open [http://localhost:3000](http://localhost:3000) and configure your stores.

4. Hit **Login** on a store card, then select the monitor in the header. Kapan loads the bundled extension at every Firefox launch and opens the store in fullscreen, even on a fresh profile. **F11** toggles Firefox fullscreen. The desktop connects automatically inside the dashboard. **Reconnect** reloads the viewer. **Close** leaves the task running.
   The X server and VNC only run while a login or redeem is in progress - port 6080 is closed the rest of the time.

### Running with Docker Compose

Prefer a compose file? Put an `.env` next to a `compose.yaml`:

```env
ENCRYPTION_KEY=
ORIGIN=http://localhost:3000
TZ=
```

```yaml
services:
  kapan:
    image: ghcr.io/enercif/kapan:latest
    container_name: kapan
    restart: unless-stopped
    ports:
      - '3000:3000'
      - '127.0.0.1:6080:6080'
    env_file:
      - .env
    volumes:
      - kapan-data:/app/.data

volumes:
  kapan-data:
```

Then pull and start it:

```bash
docker compose pull && docker compose up -d
```

Open [http://localhost:3000](http://localhost:3000) and log in to your stores as above.

Available tags:

- `latest`: newest stable release
- `1.2.3` / `1.2`: a fixed version, or the newest patch of a minor version
- `1.2.3-beta.1`: pre-release
- `main`: current state of the `main` branch
- `sha-<commit>`: a specific build

### Reverse proxy and custom domain

By default the desktop dialog loads noVNC from the dashboard's own hostname and protocol on port 6080. Behind an HTTPS proxy that port usually has no TLS, and browsers block plain HTTP inside an HTTPS page.

Create a second proxy host, e.g. `kapan-vnc.example.com`, that forwards to port 6080 with WebSockets enabled. Then set its address and recreate the container:

```env
ORIGIN=https://kapan.example.com
PUBLIC_NOVNC_URL=https://kapan-vnc.example.com
```

The Compose file only publishes 6080 on `127.0.0.1`. If the proxy runs elsewhere, put it on the same Docker network or adjust the binding.
noVNC has no password and controls your signed-in browser, so do not expose this host to the internet without authentication.

### Running the Firefox integration from this checkout

Run `docker compose up -d --build` with the included Compose file. Keep the existing data volume.
Add a store, select **Login** and complete any sign-in or verification in noVNC.
**Check Login** reopens the store without deleting your session. **Redeem Now** runs once even if scheduling is off.
The switch on each card controls that store's cron schedule. Times follow the container's `TZ`.

Each job starts Firefox ESR on Xvfb with Openbox and loads the bundled extension through a private Unix socket.
The socket is removed after installation. The extension sends its report to a one-time loopback address.
Steam and Epic use separate persistent profiles under `.data/firefox-steam` and `.data/firefox-epic`.
The jobs share one desktop and run one at a time. A second request for the same busy store is ignored.
Login sessions last up to five minutes and redemption runs up to thirty minutes.
Use noVNC for verification prompts. Keep both services on trusted networks, as noVNC has no password.

Automatic Epic runs include the extension's default acceptance of immediate delivery and loss of the withdrawal right.
Only start a run or enable scheduling if you agree to these terms. Steam skips DLC when its base game is missing.
Check the history for failures or unconfirmed claims.

### Updating

Docker run - pull the new image and recreate the container (the `kapan-data` volume keeps your data):

```bash
docker pull ghcr.io/enercif/kapan:latest
docker rm -f kapan
```

Then run the `docker run` command from above again.

Docker Compose:

```bash
docker compose pull && docker compose up -d
```

### Releasing

Creating a GitHub release also creates the tag, which builds and publishes the Docker image:

```bash
# Stable, also updates `latest`
gh release create v1.2.3 --target main --generate-notes

# Pre-release, leaves `latest` untouched
gh release create v1.2.3-beta.1 --target dev --prerelease --generate-notes
```

### Development

Use Node.js 26 and pnpm 11 to match the Docker build. The local dashboard needs a writable SQLite directory. Use Docker Compose for the full Firefox desktop.

```bash
mkdir -p .data
pnpm install
pnpm check
pnpm test
pnpm dev
```

## Version 1.0 Roadmap

The following features are planned before the `v1.0` release:

- [x] **Desktop connection** — Access Firefox directly in the dashboard dialog during login and redemption. The embedded noVNC viewer connects through port 6080.
- [ ] **More stores**: expand beyond Steam and Epic Games (e.g. GOG, Prime Gaming)
- [ ] **More notification providers**: add support for additional push notification services beyond ntfy and Telegram
- [ ] **Multiple profiles per store**: manage and redeem games across several accounts for the same store
- [ ] **Automatic login**: store encrypted credentials in the database and log in automatically without any manual interaction
- [ ] **i18n**: internationalization support for multiple languages in the UI

## Support

If you find kapan useful, consider buying me a coffee ☕

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/enercif)

## License

This project is licensed under [MIT](LICENSE).
