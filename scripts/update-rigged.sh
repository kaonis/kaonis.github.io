#!/bin/sh
# Copies the small Rigged (https://github.com/kaonis/rigged, `npm run build:embed`) into rigged/.
#   scripts/update-rigged.sh <path to a working copy of rigged>
set -eu
from=$(cd "${1:?Where is the working copy of rigged?}" && pwd)
here=$(cd "$(dirname "$0")/.." && pwd)
if [ -n "$(git -C "$from" status --porcelain)" ]; then
  echo "There are uncommitted changes in $from. Commit them first, so VERSION tells the truth." >&2
  exit 1
fi
(cd "$from/web" && npm run build:embed)
rm -rf "$here/rigged"
cp -R "$from/web/dist-embed" "$here/rigged"
git -C "$from" rev-parse HEAD > "$here/rigged/VERSION"
echo "rigged/ is now $(cut -c1-7 "$here/rigged/VERSION")"
