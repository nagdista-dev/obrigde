# Architecture

## Platform

- Linux (Ubuntu first) and Windows x64 desktop app.
- Electron app: Chromium GUI (vanilla TypeScript + HTML/CSS) plus a
  Node.js main process that runs the local bridge server.
- No separate server framework: the bridge uses Node's built-in
  `http` module.

## Stack decisions

- Electron + TypeScript for both processes.
- Vanilla TypeScript renderer (no UI framework in v1).
- Preload bridge with `contextIsolation: true`, `nodeIntegration:
  false`, and `sandbox: true`; the renderer never accesses Node,
  files, or provider keys directly.
- Packaging: `electron-builder` producing a Linux AppImage and a Windows
  NSIS installer (per-user, unsigned in v0.2.0). Windows builds run on
  `windows-latest` GitHub runners; the release workflow merges both
  platforms' artifacts plus `SHA256SUMS.txt` into one GitHub release.

## Local endpoint

- The server prefers fixed port `18080`; if it is taken, it falls
  back to an OS-assigned free port. The main process reads the
  actual port and the GUI displays and copies
  `http://127.0.0.1:<that-port>/v1`. Bound to `127.0.0.1` only.
- `GET /v1/models`: returns the combined bridge catalog — slugs
  from the OpenCode CLI's `models` command (`opencode/...`,
  `ollama/...`) merged with the upstream provider's models
  (bare ids, or `ollama/<id>` when the upstream is local Ollama),
  deduplicated.
- `POST /v1/chat/completions` routing by requested model:
  - `opencode/<model>`: executed locally via `opencode run
    --model <model>` from the installed OpenCode CLI (discovered via
    `OPENCODE_CLI_PATH`, the Rune CLI directory, the official
    `~/.opencode/bin` binary — `.exe` on Windows — or PATH `.exe`
    candidates; `.cmd` shims are skipped and every candidate is
    probed with `models` before use); messages are flattened to one
    prompt and the reply is returned as a normal (or SSE, when
    `stream: true`) chat completion.
  - `ollama/<model>`: forwarded to local Ollama
    (`http://127.0.0.1:11434/v1`) with the bare model id.
  - anything else: forwarded unchanged to the upstream provider
    (with its API key injected as `Authorization`); the upstream
    response, including streamed bodies, is returned unchanged.
- `GET /health`: local status only; not forwarded.
- With no active provider, the bridge returns an OpenAI-shaped
  `503` error. Upstream failures return `502` without exposing keys.

## Data flow

1. At launch the main process reads one upstream provider from
   the environment (`OBRIDGE_UPSTREAM_BASE_URL` and
   `OBRIDGE_UPSTREAM_API_KEY`), defaulting to local Ollama at
   `http://127.0.0.1:11434/v1`. There is no provider form in the GUI.
2. The client app sends OpenAI-compatible requests to the local
   endpoint.
3. The main process forwards the request to that upstream base URL,
   replacing the client's key with the upstream key.
4. The main process streams the provider response back to the client.

GUI actions (list models, send test request) go through the preload
IPC bridge to the same main-process provider logic. The built-in
test request goes through the local HTTP endpoint itself.

## Storage

- One JSON settings file in the Electron user-data directory
  (normally `~/.config/obrigde/config.json`), written with
  owner-only (`0600`) permissions.
- Stores only the selected model, the GUI language, and the
  collapsed model-group names (so group fold state survives
  relaunch). The upstream URL/key come from launch environment
  variables, not from this file or any GUI form.
- Nothing is uploaded or synced; requests go only to the
  configured upstream endpoint.

## Folder structure

```text
src/
├── main/       Electron main process, local server, config store
├── preload/    contextBridge API exposed to the renderer
├── renderer/   index.html, styles.css, renderer.ts (GUI)
└── shared/     constants and types shared by all processes
tests/          node:test suites run against the built output
scripts/        build script (tsc + renderer asset copy)
docs/           product and architecture documents
```

## External services

- Only the provider APIs the user configures (OpenAI-compatible
  HTTP endpoints). No hosted backend, analytics, accounts, or
  update service in v1.
