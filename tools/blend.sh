#!/bin/zsh
# Runs Blender for one room, one at a time on this machine: tools/blend.sh <id> <preview|export|bake|finish> [size] [samples] [views or pages]
# Previews land in $OUT (default /tmp/claude-502/<id>)/hr/room. Refreshes the layout JSON first.
set -e
cd "${0:A:h}/.."
export TMPDIR="${OUT:-/tmp/claude-502/$1}"; mkdir -p "$TMPDIR"
if [[ "$1" != *.py ]]; then node tools/layout.mjs "$1"; fi
LOCK=/tmp/claude-502/blender.lock
while ! mkdir "$LOCK" 2>/dev/null; do
  owner=$(cat "$LOCK/pid" 2>/dev/null || true); if [[ -n "$owner" ]] && ! kill -0 "$owner" 2>/dev/null; then rm -rf "$LOCK"; fi
  sleep 1
done
echo $$ > "$LOCK/pid"; trap 'rm -rf "$LOCK"' EXIT INT TERM
B=/Applications/Blender.app/Contents/MacOS/Blender
if [[ "$1" == *.py ]]; then f=$1; shift; "$B" -b --factory-startup --python "$f" -- "$@" 2>&1 | grep -v "^Fra:\|^Info\|^$\|^Read\|Saved:" ; else "$B" -b --factory-startup --python tools/blender/build_rooms.py -- "$@" 2>&1 | grep -v "^Fra:\|^Info\|^$\|^Read\|Saved:"; fi
