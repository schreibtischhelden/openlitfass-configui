#!/bin/sh
# The checks of this repository, the same locally and in the Pages workflow:
# format and lint (Biome), types (tsc) and the tests (scripts/test.sh, and
# scripts/stamp.test.sh for the stamp of a publication).
#
#   scripts/check.sh                  format, lint, types and unit tests
#   scripts/check.sh ../openlitfass   the same with the parity tests
#   scripts/check.sh format           write the format and the safe lint fixes
#   scripts/check.sh clean            remove the Docker volume of this checkout
#
# The tools are the devDependencies of package.json. Without Node they run in
# Docker, with node_modules in a volume of this checkout.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
volume="ol-configui-nm-$(printf '%s' "$root" | cksum | cut -d' ' -f1)"

# tools <npm script>: installs exactly the lock file and runs the script
tools() {
  if command -v npm >/dev/null 2>&1; then
    npm ci --ignore-scripts --no-audit --no-fund
    npm run "$1"
  else
    # pwd -W gives a Windows path in Git Bash; MSYS_NO_PATHCONV keeps it intact.
    dir=$(pwd -W 2>/dev/null || pwd)
    MSYS_NO_PATHCONV=1 docker run --rm -v "$dir:/src" -v "$volume:/src/node_modules" -w /src node:24-alpine \
      sh -c "npm ci --ignore-scripts --no-audit --no-fund && npm run $1"
  fi
}

case ${1:-} in
  format) tools format ;;
  clean) docker volume rm -f "$volume" >/dev/null ;;
  *)
    tools check:static
    scripts/stamp.test.sh
    scripts/test.sh "$@"
    ;;
esac
