#!/bin/bash
# Patch 7 measurement: the same recordings through two checkouts of this repo.
#   B_APP = claude/sync-tadabbur-pin at 24564a3 (before), F_APP = at 28f712b (after),
#   each with node_modules and public/models. WORK = output folder.
#   The rows name local recordings (WAV paths of the earlier harness); the audio is not in the repo.
# Then: python3 compare.py $WORK
set -e
V=$(cd "$(dirname "$0")/.." && pwd)
: "${B_APP:?}" "${F_APP:?}" "${WORK:?}"
mkdir -p "$WORK"
for v in "B:$B_APP" "F:$F_APP"; do
  tag=${v%%:*}; app=${v#*:}
  for f in "$V"/rows/*.json; do echo "$tag $app $f $(basename $f .json)"; done
done | xargs -P4 -L1 bash -c 'cd "$1" && APP=$1 ROWS=$2 OUT='"$WORK"'/$0-$3.json npx tsx '"$V"'/tools/run-taa.mts > '"$WORK"'/$0-$3.log 2>&1'
