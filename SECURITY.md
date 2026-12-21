# Security

## Supported versions

Only the latest GitHub release receives security fixes.

## Reporting a vulnerability

Please report privately via GitHub's "Report a vulnerability" button on
the Security tab of this repository. Do not open a public issue for
security problems, and never include API keys, tokens, or config files
in any report.

## How Open Bridge handles secrets

- The local bridge binds to `127.0.0.1` only — it is not reachable from
  the network.
- There is no accounts system and nothing is uploaded anywhere. Requests
  go only to the upstream provider you configured at launch.
- The upstream API key is read from the
  `OPEN_BRIDGE_UPSTREAM_API_KEY` environment variable at launch. It is
  never shown in the GUI, logged, or written to the settings file.
- The GUI settings file (selected model, language, collapsed groups)
  lives in your Electron user-data directory and contains no keys.

If you think a key was exposed, revoke/rotate it with the provider
first, then report what happened.
