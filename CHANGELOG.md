# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-21

### Changed

- Renamed the product to OBridge before this first public release
  (previously developed as "Open Bridge"); the repository, package,
  artifact, and local key now use the `obrigde` name.

### Added

- Local OpenAI-compatible bridge endpoint on `127.0.0.1` with a preferred
  fixed port (`18080`) and automatic fallback to a free port, always
  showing the actual copyable address in the GUI.
- Automatic model discovery grouped by category (Ollama, OpenCode,
  upstream), with collapse/expand state persisted across launches and a
  copy-name action per model.
- Routing by model slug: `opencode/...` models run through the installed
  OpenCode CLI (including OpenCode's free models), `ollama/...` models go
  to local Ollama, and everything else is forwarded transparently to the
  configured upstream provider.
- Arabic/English GUI (RTL/LTR) with copyable endpoint, model names, and
  local key for pasting into any OpenAI-compatible client app.
- Linux AppImage releases via GitHub.
