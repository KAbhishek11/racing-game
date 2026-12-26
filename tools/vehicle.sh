#!/bin/zsh
# Builds vehicles and photographs them: tools/vehicle.sh mudpup,noodle [out.png]   (add --no-build at the end to only photograph)
# Two at a time on this machine; others wait their turn. Must run outside a command sandbox, where Blender crashes.
cd "${0:A:h}/.."; names=$1; out=${2:-}; shift; [[ -n "$out" ]] && shift
shot=(); [[ -n "$out" ]] && shot=(--preview "$out")
export TMPDIR="/tmp/claude-502/v-${names//,/-}"; mkdir -p "$TMPDIR"; got=
until [[ -n "$got" ]]; do for n in 1 2; do L=/tmp/claude-502/vehicle-$n.lock
  if mkdir "$L" 2>/dev/null; then got=$L; echo $$ > "$L/pid"; break; fi
  o=$(cat "$L/pid" 2>/dev/null); if [[ -n "$o" ]] && ! kill -0 "$o" 2>/dev/null; then rm -rf "$L"; fi
done; [[ -n "$got" ]] || sleep 1; done
trap 'rm -rf "$got"' EXIT INT TERM
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_vehicles.py -- --only "$names" "${shot[@]}" "$@" 2>&1 | grep -v "^Fra:\|^Info\|^$\|^Read\|Saved:"
