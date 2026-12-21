# Product

Name: OBridge

## Problem

Apps that need AI features normally have to pay a provider API.
OBridge gives any client app one local place that connects it
to free models instead: it shows a local endpoint to paste into the
client, lists free model names to copy, and provides the key to
paste — then forwards requests to free/local providers.

## Users

- Anyone running Linux (Ubuntu first) or Windows who has a client app that
  can use an OpenAI-compatible API and wants free models instead
  of a paid provider.
- Users who are not comfortable with a terminal (GUI-first flow),
  and developers (source + environment configuration).
- Languages: Arabic and English.

## Context

The app runs locally on the user's machine. The client app uses
the local endpoint shown in the GUI and sends requests through it.
The app forwards requests to free/local providers and returns the
responses. Any OpenAI-compatible client can use the same endpoint.

## Core features (v1)

- Forward to one upstream OpenAI-compatible provider selected at
  launch via environment (`OBRIDGE_UPSTREAM_BASE_URL`,
  `OBRIDGE_UPSTREAM_API_KEY`), defaulting to a local Ollama
  endpoint. There is no provider-management form in the GUI.
- Display models automatically, grouped by category (Ollama,
  OpenCode, upstream), each with a copy-name action: the upstream
  provider's models plus the models available inside the installed
  OpenCode CLI (`opencode/...`, including its free models, listed
  by running the OpenCode CLI's `models` command). Groups can be
  collapsed/expanded and that state persists across launches.
- Provide a local endpoint that the client app can send requests
  through, with copyable endpoint, model names, and key.
- Route chat requests by model: `opencode/...` via the OpenCode
  CLI, `ollama/...` to local Ollama, anything else to the upstream.
- Test a connection and/or send a test request from the GUI.
- Desktop app for Linux (Ubuntu first) and Windows (x64 NSIS installer).
- GUI in Arabic and English, with RTL (Arabic) and LTR (English)
  layouts.
- Settings stay on the user's own device; the upstream key comes
  from launch environment variables, never from the GUI.

## Out of scope (v1)

- A built-in chat client that replaces the user's own client app.
- Accounts, cloud sync, or a centrally hosted server.
- Billing or payments.
- Adapters for APIs that are not OpenAI-compatible.
- Complex usage tracking or advanced routing/fallback between
  providers.
- macOS builds.

## Success criteria

The v1 succeeds when the user can copy the endpoint, a free model
name, and the key from the GUI into their client app, send a
request through the local endpoint, and receive a reply.

## Distribution and constraints

- Free and open source under the MIT License.
- Local-only on the user's machine; zero hosting cost.
- Internet is required only to reach a cloud provider. A local
  provider (for example Ollama) can work without external internet.
- No accounts, registration, or paid services in v1.
- GitHub releases: Linux AppImage and Windows NSIS installer (x86_64/x64).
  The Windows installer is unsigned; SmartScreen steps are documented.
- Local endpoint: bound to localhost only. Preferred fixed port
  `18080`; if it is occupied, the app falls back to another free
  port. The GUI always shows the actual address for copying.
