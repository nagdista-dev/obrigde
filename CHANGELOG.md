# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-21

### Added

- UI motion and interaction polish: loading spinner and skeleton rows for
  model loading, copy-button feedback, animated group collapse/expand,
  pulsing server-status dot, and fade-in for status, error, and test
  responses. All motion uses `transform`/`opacity` only and is fully
  disabled when the OS requests reduced motion.

## [0.2.0] - 2026-12-21

### Added

- Windows support: x64 NSIS installer builds on native Windows GitHub
  runners, shipped alongside the Linux AppImage in each release.
- Windows OpenCode CLI discovery (`.exe` binaries under
  `%USERPROFILE%\.opencode\bin` and PATH; `.cmd` shims are skipped).

### Notes

- The Windows installer is unsigned for now; SmartScreen may require
  choosing “More info → Run anyway” after verifying the checksum in
  `SHA256SUMS.txt`.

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
