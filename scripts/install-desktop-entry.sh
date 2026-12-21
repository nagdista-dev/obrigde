#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$HOME/.local/share/applications"
ICON_DIR="$HOME/.local/share/icons/hicolor/512x512/apps"

mkdir -p "$APP_DIR" "$ICON_DIR"
chmod +x "$ROOT/scripts/run-desktop.sh"

sed "s|__OPEN_BRIDGE_LAUNCHER__|$ROOT/scripts/run-desktop.sh|" \
  "$ROOT/packaging/open-bridge.desktop" > "$APP_DIR/open-bridge.desktop"
chmod 644 "$APP_DIR/open-bridge.desktop"

install -m 644 "$ROOT/assets/icon.png" "$ICON_DIR/open-bridge.png"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" >/dev/null 2>&1 || true
fi

echo "Installed Open Bridge shortcut and icon."
echo "Desktop entry: $APP_DIR/open-bridge.desktop"
echo "Icon: $ICON_DIR/open-bridge.png"
echo "Restart Open Bridge so the dock uses the new icon."
