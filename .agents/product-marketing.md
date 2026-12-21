# Product Marketing Context

**Document version:** v1
**Last updated:** 2026-12-21

## Product Overview

**One-liner:** OBridge gives any app free AI models through one local
OpenAI-compatible endpoint, with a GUI that shows exactly what to copy.

**What it does:** OBridge is a Linux desktop app. It runs a local
OpenAI-compatible bridge server on `127.0.0.1` (preferred port 18080,
falling back to any free port) and shows the user three copyable things
for their client app: the endpoint address, free model names, and the
local API key. Requests are routed by model slug: `opencode/...` models
run through the installed OpenCode CLI (including OpenCode's free
models), `ollama/...` models go to local Ollama, and everything else is
forwarded to a configured upstream OpenAI-compatible provider.

**Product category:** Local AI bridge / OpenAI-compatible proxy for free
and local models.

**Product type:** Free open-source (MIT) Linux desktop application
(Electron), distributed as an AppImage.

**Business model:** Free and open source; no accounts, no paid tier.

## Target Audience

**Target companies:** Individual developers and small teams building
apps that need AI features without paying per-token provider APIs.

**Decision-makers:** The developer/builder of the client app.

**Primary use case:** Their app needs an AI backend, but paid APIs cost
money — they want free/local models behind a standard OpenAI-compatible
endpoint instead.

**Jobs to be done:**

- "Give my app an AI endpoint I don't have to pay a provider for."
- "Let me use the free models that already exist inside OpenCode and on
  my own machine (Ollama) from my own program."
- "Set this up without touching a terminal or hand-editing config files."

**Use cases:**

- A desktop/web app with a "Custom OpenAI-compatible provider" settings
  screen (Address / Model / API key) pointed at OBridge.
- A developer reusing OpenCode's free models from their own tooling.
- A Linux user running Ollama locally who wants one GUI for local +
  OpenCode free models.

## Problems & Pain Points

**Core problem:** AI features usually mean paying a provider API.
Free/local models exist (OpenCode's free tier, Ollama), but they are
locked inside their own clients/tools and each has different setup.

**Why alternatives fall short:**

- Paid provider APIs: direct cost per request, account/key management.
- CLI-only bridges for OpenCode free models: terminal/systemd/Bun
  setup that non-technical users can't follow, and no GUI for endpoint,
  model names, or keys.
- Configuring providers manually in each client app: repeated endpoint,
  model-name, and key entry per app and per provider.

**What it costs them:** Money (API bills), or time/friction (terminal
setup per tool).

**Emotional tension:** Wanting AI features in their app without a bill
arriving, and without becoming a DevOps project.

## Competitive Landscape

**Direct:** `opencode-free-bridge` variants and similar OpenAI-compatible
bridges for OpenCode free models — they solve the same routing problem
but are CLI/server tools aimed at terminal users, not a desktop GUI.

**Secondary:** Using Ollama/OpenCode only inside their own apps (works,
but the models can't be reused by your own program).

**Indirect:** Paying a hosted provider API (OpenAI/Groq/etc.) directly
from the client app — simplest setup, but costs per request.

## Differentiation

**Key differentiators:**

- A graphical Linux desktop app: endpoint, grouped free model names,
  and key are displayed for copying — no terminal required.
- One bridge for three sources: OpenCode free models (via the installed
  OpenCode CLI), local Ollama models, and any OpenAI-compatible upstream.
- Models grouped by category (Ollama / OpenCode / upstream) with
  collapsible, persistent groups; Arabic and English (RTL/LTR) GUI.
- The bridge finds a free local port itself (preferred 18080) and always
  shows the actual address to copy.

**How we do it differently:** Instead of a headless server you configure
in a shell, OBridge is a desktop window whose whole job is to surface
the three values a client app needs (Address / Model / API key) and to
route requests to free/local backends, including the real OpenCode CLI
for `opencode/...` models.

**Why that's better:** A non-terminal user can go from download to a
working AI-backed app by copying three fields.

**Why customers choose us:** It is the only GUI-first way to reuse
OpenCode's free models and local Ollama models from your own program
without paying a provider API.

## Objections

| Objection | Response |
|-----------|----------|
| "I already have Ollama/OpenCode — why OBridge?" | Those tools serve their own apps; OBridge exposes the same models as a standard local OpenAI-compatible endpoint any app can call. |
| "Is the key safe?" | The bridge binds to 127.0.0.1 only. The displayed key is a local placeholder; the real upstream key comes from a launch environment variable and is never shown in the GUI or stored in settings. |
| "Linux only?" | Yes for now (Ubuntu first). The bridge protocol itself is portable; a GUI-first Linux app is the v1 scope. |

**Anti-persona:** Server/DevOps teams wanting a headless, multi-user,
cloud-hosted gateway with auth and usage billing (use a server-side
gateway instead); anyone needing Windows/macOS today.

## Switching Dynamics

**Push:** Paid API bills, or free models being trapped inside OpenCode/Ollama.

**Pull:** Copy three values into your client app and use free models.

**Habit:** Paying a provider API because "that's how AI apps work."

**Anxiety:** Setup complexity, keys leaking, ports conflicting — handled
by localhost-only binding, env-only upstream keys, auto free-port fallback,
and a no-terminal GUI.

## Customer Language

**How they describe the problem:**

- "عايز endpoint لبرنامجي من غير ما أدفع فلوس لـ provider"
- "المودلز المجانية موجودة جوه OpenCode بس برنامجي مش بيقدر يستخدمها"

**How they describe us:**

- "بيوفرّلي الـ endpoint والمودلز والـ key في مكان واحد"

**Words to use:** local endpoint, free models, copy Address/Model/API key,
OpenAI-compatible, no terminal needed, localhost only.

**Words to avoid:** "unlimited free API" (free tiers have limits),
"official OpenCode product" (OBridge is an independent community tool).

**Glossary:**

| Term | Meaning |
|------|---------|
| Local endpoint | The bridge address (`http://127.0.0.1:<port>/v1`) pasted as Base URL in a client app. |
| Local key | Safe placeholder key (`obrigde-local`) pasted into the client; the bridge swaps in the real upstream key. |

## Brand Values

**1. Show, don't shell.**
*Costs us:* TBD — confirm with maintainer.

**2. Copy three things and go.**
*Costs us:* TBD — confirm with maintainer.

**Where each one is enforced:** TBD — confirm with maintainer.

## Brand Voice

| Attribute | Means | Doesn't mean | Example line |
|-----------|-------|--------------|--------------|
| Plain | Short, direct sentences a non-terminal user understands | Dumbed-down or patronizing | "Copy this address into your app." |
| Honest | State limits (free tiers rotate, Linux only, unsigned download) | Overselling "unlimited free API" | "Free-tier limits are set by the upstream provider." |

**Tone by context:**

- Support: calm, step-shaped (Address → Model → Key).
- Launch: problem-first ("your app needs AI, paid APIs cost money").
- Errors: say what failed and what to copy/check next.

**Terms we own:** OBridge, grouped free models.
**Never use (and why):** "official" next to OpenCode/Ollama (OBridge is
independent community software).

## Proof Points

**Metrics:** None yet (pre-launch v0.1.0).

**Customers:** Maintainer's own apps; no public testimonials yet.

**Testimonials:** None yet — collect from first external users.

**Value themes:**

| Theme | Proof |
|-------|-------|
| No-terminal setup | GUI shows endpoint, grouped models, and key for copying |
| Real OpenCode free models | `opencode models` discovery + requests executed via the installed OpenCode CLI (verified live against `opencode/big-pickle`) |
| Local/private | Localhost-only binding, env-only upstream keys, no accounts/sync |

## Goals

**Business goal:** Adoption — anyone with the same problem finds OBridge
(via search, AI assistants, and communities) and tries it.

**Conversion action:** Download the AppImage (or star/clone the repo) and
paste the three values into their client app.

**Current metrics:** Fresh GitHub release v0.1.0; no traffic data yet.

## Learnings

| Date | Learning | Evidence | Applies to | Status |
|------|----------|----------|------------|--------|
| 2026-12-21 | GUI-first positioning is the wedge vs CLI-only bridges | Competitor bridges found in AI-search results are terminal/server tools | Messaging, launch posts | watch |

## Changelog

- v1 (2026-12-21) — Initial context auto-drafted from the repo at public launch.
