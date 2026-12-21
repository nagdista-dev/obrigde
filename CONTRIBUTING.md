# Contributing to Open Bridge

Thanks for helping improve Open Bridge. This is a small Electron app:
a local OpenAI-compatible bridge server plus a vanilla TypeScript GUI.

## Development setup

Requires Linux, Node.js 20+, and npm.

```bash
npm ci
npm start
```

`npm start` builds the app and launches it. If Electron's sandbox helper
is not setuid-root on your machine, the launcher warns and falls back to
`--no-sandbox` for the source run; the packaged AppImage does not need
that fallback.

## Before opening a pull request

```bash
npm test
npm run typecheck
npm run pack:linux
```

Please also:

- Read `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` before structural changes.
- For UI changes, reuse the existing components and CSS tokens in
  `src/renderer/styles.css`; do not add a separate stylesheet or new
  raw colors/spacing values in components.
- Keep the GUI working in both Arabic (RTL) and English (LTR).
- Never commit API keys, tokens, local config files, or anything from
  your Electron user-data directory. Upstream keys belong in launch
  environment variables only (see `README.md`).

## Reporting bugs

Open a GitHub issue with your Linux distribution, how you launched the
app (AppImage or `npm start`), what you pasted into your client app
(endpoint/model/key field names are fine — never paste the key itself),
and the exact error message shown in the GUI or terminal.
