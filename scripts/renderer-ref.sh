#!/bin/sh
# Prints the markdown-pages.js release (git tag) pinned in package.json.
# Dependabot updates that pin; the Pages workflow and scripts/preview.sh
# check out the tag this prints.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
ref=$(sed -n 's/.*"github:schreibtischhelden\/markdown-pages\.js#\([^"]*\)".*/\1/p' "$root/package.json")
if [ -z "$ref" ]; then
  echo "renderer-ref.sh: no markdown-pages.js pin in package.json" >&2
  exit 1
fi
echo "$ref"
