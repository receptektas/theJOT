#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ ! -L build && ! -L build/chromium ]] || exit 1
mkdir -p build
stage="$(mktemp -d build/stage.XXXXXXXX)"
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage/chromium"
cp -R src/. "$stage/chromium/"
cp -R LICENSE THIRD_PARTY_NOTICES.md licenses "$stage/chromium/"
export JOT_STAGE="$stage/chromium"
bash tools/vendor.sh
find "$JOT_STAGE" -name .DS_Store -delete
node tools/check.mjs "$JOT_STAGE"
if [[ -e build/chromium ]]; then
  [[ -f build/chromium/manifest.json ]] || exit 1
  mv build/chromium "$stage/previous"
fi
if ! mv "$JOT_STAGE" build/chromium; then
  [[ ! -d "$stage/previous" ]] || mv "$stage/previous" build/chromium
  exit 1
fi
echo "Built build/chromium"
