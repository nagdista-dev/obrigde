# OBridge

[![CI](https://github.com/nagdista-dev/obrigde/actions/workflows/ci.yml/badge.svg)](https://github.com/nagdista-dev/obrigde/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

OBridge is a local Linux/Windows desktop app that lets any app use free AI
models through one local OpenAI-compatible endpoint — no paid provider
API required for the free/local routes it bridges.

It gives your client app exactly three things to copy:

1. **Address** — a local endpoint such as `http://127.0.0.1:18080/v1`
2. **Model** — a free model name (from Ollama, OpenCode, or your
   configured upstream provider)
3. **API key** — a local key the bridge replaces with the real upstream
   key before sending

![OBridge GUI](docs/assets/screenshot.png)

![OBridge in motion: loading models with a spinner and skeleton rows, copying the endpoint with check feedback, and collapsing the OpenCode model group](docs/assets/demo.gif)

The interface is animated only where it helps: a spinner and skeleton
rows while models load, a check mark when something is copied, smooth
collapse/expand for model groups, and a pulsing server-status dot. All
motion uses `transform`/`opacity` and is fully disabled when your OS
requests reduced motion.

## Why use OBridge instead of a paid API?

If your app needs AI features, the usual path is a paid provider API:
sign up, create a key, configure it in every app, and pay per request.
OBridge exists for the cases where free or local models are enough —
models already on your machine in Ollama, and the free models available
inside OpenCode — but locked inside those tools' own apps.

| Approach | Cost | Setup | Best for |
|----------|------|-------|----------|
| Paid provider API in your app | Pay per request | Account + key per app | Production apps needing guaranteed hosted capacity |
| CLI-only OpenCode bridges | Free-tier limits apply | Terminal/services/config files | Terminal-comfortable developers |
| **OBridge** | Free itself (MIT); upstream free/local limits apply | Download, launch, copy Address/Model/API key — no terminal | Linux users who want OpenCode free models and local Ollama models inside their own app |

## Frequently asked questions

**Is OBridge free?** Yes — free and open source under the MIT License.
The models it bridges may be local (Ollama), free-tier (OpenCode free
models, subject to upstream limits), or a provider you configure.

**Do I need OpenCode or Ollama installed?** OBridge works best with at
least one of them. With Ollama running you get `ollama/...` models;
with the OpenCode CLI installed you also get its `opencode/...` free
models. With neither, point OBridge at any OpenAI-compatible upstream
via launch environment variables.

**Which apps can use OBridge?** Any client that accepts a custom
OpenAI-compatible provider (Base URL/Address, Model, API key) — a
self-built app, a chat front-end, or an agent harness.

**Does OBridge work on Windows or macOS?** Windows is supported from
v0.2.0 (x64 NSIS installer). Linux (Ubuntu first) ships as an x86_64
AppImage. macOS is not supported yet.

**Are my API keys safe?** The bridge binds to `127.0.0.1` only. Your
upstream key comes from a launch environment variable, is never shown
in the GUI, and is not stored in the settings file.

## How it works

OBridge runs a small server on `127.0.0.1` (preferred port `18080`;
if taken, another free port — the GUI always shows the actual address
to copy). Point any OpenAI-compatible client at that address and send
requests as usual. Routing is by model name:

- `opencode/<model>` — executed through your installed OpenCode CLI,
  including the free models available inside OpenCode
  (for example `opencode/big-pickle`).
- `ollama/<model>` — forwarded to your local Ollama
  (`http://127.0.0.1:11434/v1`) with the bare model id.
- anything else — forwarded transparently to the upstream provider
  configured at launch (for example Groq), with its API key injected.

Models load automatically in the GUI, grouped by category (Ollama,
OpenCode, upstream). Groups can be collapsed, and that state is
remembered across launches. Streaming (`stream: true`) is supported.

## Download

From the [latest release](https://github.com/nagdista-dev/obrigde/releases/latest),
verify downloads with `SHA256SUMS.txt` from the same release.

**Linux (AppImage, x86_64, Ubuntu first):**

```bash
chmod +x obrigde-*.AppImage
./obrigde-*.AppImage
```

The AppImage is unsigned; your desktop may ask you to confirm running
an app from a download — that is normal for community releases.

**Windows (x64 installer, from v0.2.0):** download `obrigde-*-x64.exe`
and run it (per-user install, no administrator rights needed). The
installer is unsigned, so Windows SmartScreen may show a blue warning:
choose **More info → Run anyway** to continue. The bridge itself only
listens on `127.0.0.1`, but review any installer you download before
running it.

## Run from source

Requires Linux or Windows, Node.js 20+, and npm:

```bash
npm ci
npm start
```

The upstream provider defaults to a local Ollama endpoint
(`http://127.0.0.1:11434/v1`, no key needed). To use another free
provider, set it at launch:

```bash
OBRIDGE_UPSTREAM_BASE_URL=https://api.groq.com/openai/v1 \
OBRIDGE_UPSTREAM_API_KEY=your-key \
npm start
```

The legacy `OPEN_BRIDGE_UPSTREAM_*` variable names are still accepted
as fallbacks. OpenCode models are found automatically (the official
OpenCode CLI binary — on Windows typically
`%USERPROFILE%\.opencode\bin\opencode.exe` — or `opencode`/`opencode-cli`
in your PATH; `.cmd` npm shims are skipped). Set
`OPENCODE_CLI_PATH=/path/to/opencode-cli` (or `.exe` on Windows) to
override discovery.

Then, in your client app:

1. **Address** — paste the local endpoint copied from OBridge.
2. **Model** — paste a copied model name (exact slug, e.g.
   `opencode/big-pickle` or `ollama/qwen2.5:3b`).
3. **API key** — paste the local key copied from OBridge
   (`obrigde-local`).

## App icon in the dock (Linux source runs)

When running from source, install the local desktop entry and icon
once so GNOME shows the OBridge icon instead of the default
Electron icon:

```bash
npm run install:desktop
```

Then restart the app.

## Privacy

- The bridge binds to `127.0.0.1` only; it is not reachable from the
  network.
- Nothing is uploaded or synced. Requests go only to the provider
  routes above.
- The upstream API key comes from a launch environment variable. It is
  never shown in the GUI, logged, or written to the settings file.
- The settings file (selected model, language, collapsed groups) lives
  in your Electron user-data directory (normally
  `~/.config/obrigde/config.json`).

See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## Troubleshooting

- **Port already in use** — normal: OBridge falls back to another
  free port. Always copy the address shown in the app.
- **`npm start` shows a sandbox-helper warning** — Electron's
  `chrome-sandbox` helper is not setuid-root after a user `npm install`.
  The launcher falls back to `--no-sandbox` for source runs. Fix it once
  with `sudo chown root:root node_modules/electron/dist/chrome-sandbox && sudo chmod 4755 node_modules/electron/dist/chrome-sandbox`,
  or just use the AppImage.
- **Windows SmartScreen warning** — the installer is unsigned (no paid
  code-signing certificate yet). Verify the download with
  `SHA256SUMS.txt`, then choose **More info → Run anyway**.
- **No models listed** — Ollama may not be running and the OpenCode CLI
  may not be installed/found. The endpoint and key are still shown;
  start Ollama (`ollama serve`) or install OpenCode, then reopen the app.
  On Windows, make sure the OpenCode CLI is the real `.exe` binary
  (official installer) rather than an npm `.cmd` shim, or point
  `OPENCODE_CLI_PATH` at the `.exe` directly.
- **GPU/VSync errors in the terminal** — harmless graphics-driver noise
  from Electron; the app still runs.

## Development

```bash
npm test          # unit + bridge tests (fake upstreams, no network)
npm run typecheck
npm run pack:linux   # Linux AppImage
npm run pack:win     # Windows NSIS installer (run on Windows)
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and `docs/ARCHITECTURE.md`.

## License

[MIT](LICENSE)
