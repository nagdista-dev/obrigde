# OBridge: free AI models for your own app, without a paid API

Your app needs AI. The obvious path is a paid provider API: sign up,
create a key, configure every app, and pay per request.

But there is a large pile of capable models already sitting on your
machine or inside tools you may already use — local models in
[Ollama](https://ollama.com), and the free models available inside
[OpenCode](https://opencode.ai). The problem: those models live inside
their own apps. Your program can't call them.

[OBridge](https://github.com/nagdista-dev/obrigde) fixes that with a
deliberately small idea. It is a Linux desktop app that shows you
exactly three things to copy into your client app:

1. **Address** — a local OpenAI-compatible endpoint, for example
   `http://127.0.0.1:18080/v1`
2. **Model** — a free model name from the grouped list, for example
   `opencode/big-pickle`, `opencode/muse-ember-1.1-free`, or
   `ollama/qwen2.5:3b`
3. **API key** — a local key (`obrigde-local`) that the bridge swaps
   for the real upstream key before sending

Point any app with custom OpenAI-compatible provider settings at that
address, and it can use the free models. No terminal required, no
account, nothing leaves your machine except the requests your app was
already going to make.

![OBridge GUI](assets/screenshot.png)

## How routing works

Requests are routed by model slug:

- `opencode/...` models are executed through your installed OpenCode
  CLI, so OpenCode's free models work from your app too.
- `ollama/...` models go to your local Ollama server.
- Anything else is forwarded transparently to an upstream provider you
  configure at launch (Groq, OpenRouter, a local server, …).

The bridge binds to `127.0.0.1` only, prefers port 18080, and falls back
to another free port if needed. The GUI always shows the actual address
to copy. Models are grouped by category (Ollama, OpenCode, upstream)
with collapsible groups that remember their state.

## New in the 0.2 series

- **Windows support (0.2.0):** a per-user NSIS installer for Windows 10/11
  x64 shipped alongside the Linux AppImage.
- **Interface polish (0.2.1):** loading spinner and skeleton rows, copy
  feedback on every copy button, smooth model-group collapse/expand, and
  a pulsing server-status indicator — all `transform`/`opacity` motion
  that switches off completely when your OS requests reduced motion.

![OBridge in motion](assets/demo.gif)

## Try it

Download the Linux AppImage or the Windows installer from the
[latest release](https://github.com/nagdista-dev/obrigde/releases/latest),
run it, copy the three values into your app, and send a test request.
(The Windows installer is unsigned, so SmartScreen may ask you to
confirm running it.) Prefer source? `npm ci && npm start`
(Node.js 20+).

OBridge is free and open source under the MIT License. It is an
independent community tool, not an official OpenCode or Ollama product,
and free-tier availability/limits are set by the upstream providers.

- Repository: https://github.com/nagdista-dev/obrigde
- Documentation: https://nagdista-dev.github.io/obrigde/
