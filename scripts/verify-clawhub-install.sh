#!/usr/bin/env bash
set -euo pipefail

SKILL_PATH="$HOME/.openclaw/workspace/skills/uncagd/SKILL.md"

echo "Checking skill file path..."
test -f "$SKILL_PATH" && echo "installed"

echo "Listing skill registrations..."
openclaw skills list | grep -i uncagd

echo "First lines of installed SKILL.md..."
sed -n '1,40p' "$SKILL_PATH"

echo "Restarting gateway..."
openclaw gateway restart

echo "Done."
