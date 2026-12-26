#!/bin/sh
# Tests of the source test mode (site/assets/sourcetest.js) in headless
# Chrome: the unit tests and, given an openlitfass checkout, the parity
# tests. These run the cases of tests/sourcetest/cases.json through the
# core's Go code (tests/sourcetest/parity_test.go, in a copy of the core's
# backend/ in a temporary directory; the core checkout stays as it is) and
# check that the test mode gives the same events.
# The same run checks the migrated instances of tests/migrations/cases.json
# with the core. The check of a loaded instance (site/assets/corecheck.js) is held to the core
# too: its verdicts to the core's loaders (tests/corecheck), its field list,
# the generated part of the schema (site/assets/schema/core/), to the core's
# structs (scripts/schema.sh, tests/schema).
#
# The field reference of the documentation is held to the schema (tests/docs).
#
# The stylesheet of the config UI is held to the core's design tokens
# (tests/tokens).
#
# The compose generator (tests/compose) is checked the same way: its unit
# tests, `docker compose config` on the files it writes and, with a core
# checkout, the parity of its OL_ variables.
#
#   scripts/test.sh                  unit tests
#   scripts/test.sh ../openlitfass   unit and parity tests
#   scripts/test.sh ../openlitfass ../openlitfass-docs
#                                    and the check of the docs
#   scripts/test.sh "" ../openlitfass-docs
#                                    unit tests and the check of the docs
#
# Needs Chrome or Chromium (CHROME=<path> to choose one) and, for the
# parity tests, Go; without Go, the official Go image in Docker.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
out=tests/sourcetest/out
rm -rf "$out"
mkdir -p "$out"

# Windows paths for Docker and file:// URLs in Git Bash
winpath() { (cd "$1" && (pwd -W 2>/dev/null || pwd)); }

chrome=${CHROME:-}
if [ -z "$chrome" ]; then
  for c in google-chrome chromium chromium-browser; do
    if command -v "$c" >/dev/null 2>&1; then chrome=$c; break; fi
  done
fi
if [ -z "$chrome" ]; then
  echo "test.sh: no Chrome or Chromium found; set CHROME" >&2
  exit 1
fi

# dump <folder> <page>: the page after its scripts have run, as HTML
dump() {
  dir=$(winpath "$1")
  case $dir in
    /*) url="file://$dir/$2" ;;
    *) url="file:///$dir/$2" ;;
  esac
  "$chrome" --headless --disable-gpu --no-sandbox --no-first-run --allow-file-access-from-files \
    --virtual-time-budget=30000 --dump-dom "$url"
}

query=""
if [ -n "${1:-}" ]; then
  core=$(cd "$1" && pwd)
  if [ ! -f "$core/backend/go.mod" ]; then
    echo "test.sh: $1 is not an openlitfass checkout" >&2
    exit 1
  fi
  # The Go harness runs in a copy of backend/: two runs against one core
  # checkout do not get in each other's way, and the checkout stays clean.
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  cp -R "$core/backend" "$work/backend"
  harness="$work/backend/internal/sources/zz_configui_parity_test.go"
  cp tests/sourcetest/parity_test.go "$harness"
  harness2="$work/backend/internal/settings/zz_configui_instance_test.go"
  cp tests/instance/parity_test.go "$harness2"
  harness7="$work/backend/internal/settings/zz_configui_compose_test.go"
  cp tests/compose/parity_test.go "$harness7"
  harness8="$work/backend/internal/instance/zz_configui_migrations_test.go"
  # the check of a loaded instance (tests/corecheck)
  harness9="$work/backend/internal/sources/zz_configui_corecheck_test.go"
  harness10="$work/backend/internal/sources/zz_configui_limits_test.go"
  cp tests/corecheck/verdict_test.go "$harness9"
  cp tests/migrations/parity_test.go "$harness8"
  cp tests/sourcetest/limits_test.go "$harness10"
  # the limits of instance.json in the schema, for the core's code
  dump tests/instance limits.html 2> "$out/chrome.log" | sed -n 's/.*<pre id="limits">\(.*\)<\/pre>.*/\1/p' > "$out/limits.json"
  # the limits of the source files as well
  dump tests/sourcetest limits.html 2> "$out/chrome.log" | sed -n 's/.*<pre id="limits">\(.*\)<\/pre>.*/\1/p' > "$out/source-limits.json"
  run="go test -count=1 -run ^TestConfigUIParity ./internal/sources/"
  run2="go test -count=1 -run ^TestConfigUIInstanceParity ./internal/settings/"
  run4="go test -count=1 -run ^TestConfigUIComposeParity\$ ./internal/settings/"
  run5="go test -count=1 -run ^TestConfigUIMigrations\$ ./internal/instance/"
  run6="go test -count=1 -run ^TestConfigUICoreCheck\$ ./internal/sources/"
  if command -v go >/dev/null 2>&1; then
    (cd "$work/backend" && CONFIGUI_SOURCE_LIMITS="$root/$out/source-limits.json" CONFIGUI_CASES="$root/tests/sourcetest/cases.json" CONFIGUI_EXPECTED="$root/$out/expected.json" $run)
    (cd "$work/backend" && CONFIGUI_LIMITS="$root/$out/limits.json" CONFIGUI_LANGUAGES="$root/tests/instance/languages.json" $run2)
    (cd "$work/backend" && CONFIGUI_VARIABLES="$root/tests/compose/variables.json" $run4)
    (cd "$work/backend" && CONFIGUI_MIGRATIONS="$root/tests/migrations/cases.json" $run5)
    (cd "$work/backend" && CONFIGUI_CORECHECK="$root/tests/corecheck/cases.json" $run6)
  else
    version=$(sed -n 's/^go \([0-9]*\.[0-9]*\).*/\1/p' "$core/backend/go.mod")
    MSYS_NO_PATHCONV=1 docker run --rm \
      -v "$(winpath "$work/backend"):/core" -v "$(winpath "$root/tests/sourcetest"):/tests" -v "$(winpath "$root/tests/instance"):/instance" -v "$(winpath "$root/tests/migrations"):/migrations" -v "$(winpath "$root/tests/compose"):/compose" -v "$(winpath "$root/tests/corecheck"):/corecheck" -w /core \
      -e CONFIGUI_SOURCE_LIMITS=/tests/out/source-limits.json -e CONFIGUI_CASES=/tests/cases.json -e CONFIGUI_EXPECTED=/tests/out/expected.json -e CONFIGUI_LIMITS=/tests/out/limits.json -e CONFIGUI_LANGUAGES=/instance/languages.json \
      -e CONFIGUI_MIGRATIONS=/migrations/cases.json \
      -e CONFIGUI_VARIABLES=/compose/variables.json \
      -e CONFIGUI_CORECHECK=/corecheck/cases.json \
      "golang:$version" sh -c "$run && $run2 && $run4 && $run5 && $run6"
  fi
  { printf 'window.PARITY_CASES = '; cat tests/sourcetest/cases.json; printf ';\n'; } > "$out/cases.js"
  { printf 'window.PARITY_EXPECTED = '; cat "$out/expected.json"; printf ';\n'; } > "$out/expected.js"
  query="?parity=1"
  # the keys and types of the core's config structs, as a second copy of the
  # generated part of the schema for the comparison (tests/schema)
  scripts/schema.sh -o "$out/schema.js" "$core"
  sed -n 's/^export const CORE_SCHEMA = /window.CORE_SCHEMA = /; /^window.CORE_SCHEMA = /,$p' "$out/schema.js" > "$out/schema-fresh.js"
  # the config files of the example instance, by path (tests/schema/values.js)
  {
    printf 'window.CORE_EXAMPLES = {\n'
    for file in "$core"/example-instance/*.json "$core"/example-instance/sources/*.json "$core"/example-instance/inbox/*.json; do
      [ -f "$file" ] || continue
      printf '"%s": ' "${file#"$core"/example-instance/}"
      cat "$file"
      printf ',\n'
    done
    printf '};\n'
  } > "$out/examples.js"
  # the source presets of the core, as the site loads them (scripts/assemble.sh)
  {
    printf 'window.CORE_PRESETS = {\n'
    for file in "$core"/backend/internal/config/presets/*.json; do
      name=$(basename "$file" .json)
      printf '"%s": Object.assign(' "$name"
      cat "$file"
      printf ', { name: "%s" }),\n' "$name"
    done
    printf '};\n'
  } > "$out/presets.js"
  # the colour tokens and the stylesheets that use them (tests/theme)
  js_text() { sed -e 's/\\/\\\\/g' -e 's/`/\\`/g' -e 's/\$/\\$/g' "$@"; }
  {
    printf 'window.CORE_TOKENS = `'; js_text "$core/web/css/tokens.css"
    printf '`;\nwindow.CORE_STYLES = `'
    for file in "$core"/web/css/*.css; do
      case $file in */tokens.css|*/theme.css) ;; *) js_text "$file" ;; esac
    done
    printf '`;\n'
  } > "$out/tokens.js"
fi

# the pages of a docs checkout, for the check of their field reference
# (tests/docs)
if [ -n "${2:-}" ]; then
  # the docs keep a folder per version: take the one in preparation, else the
  # latest released one (site/versions.json)
  version=
  for key in preparation latest; do
    if [ -z "$version" ] && [ -f "$2/site/versions.json" ]; then
      version=$(sed -n "s/.*\"$key\": *\"\([0-9.]*\)\".*/\1/p" "$2/site/versions.json")
    fi
  done
  pages=$2/site/v$version/pages
  if [ -z "$version" ] || [ ! -d "$pages" ]; then
    echo "test.sh: $2 is not an openlitfass-docs checkout" >&2
    exit 1
  fi
  echo "test.sh: checking the docs of version $version"
  {
    printf 'window.DOCS_PAGES = {};\n'
    for page in "$pages"/*.md; do
      printf 'window.DOCS_PAGES["%s"] = `' "$(basename "$page" .md)"
      sed -e 's/\\/\\\\/g' -e 's/`/\\`/g' -e 's/\$/\\$/g' "$page"
      printf '`;\n'
    done
  } > "$out/docs.js"
else
  echo "test.sh: no docs checkout, the field reference of the docs is not checked" >&2
fi

# the stylesheet of the config UI (tests/tokens)
{
  printf 'window.CONFIG_STYLES = `'; sed -e 's/\\/\\\\/g' -e 's/`/\\`/g' -e 's/\$/\\$/g' site/assets/configui.css; printf '`;\n'
} > "$out/styles.js"

# the files the compose generator must write (tests/compose)
{
  printf 'window.COMPOSE_VARIABLES = '; cat tests/compose/variables.json; printf ';\nwindow.COMPOSE_FILES = {};\n'
  for file in tests/compose/*.yaml; do
    printf 'window.COMPOSE_FILES["%s"] = `' "$(basename "$file" .yaml)"
    sed -e 's/\r//' -e 's/\\/\\\\/g' -e 's/`/\\`/g' -e 's/\$/\\$/g' "$file"
    printf '`;\n'
  done
} > "$out/compose.js"
# Compose checks them against the Compose specification
if docker compose version >/dev/null 2>&1; then
  for file in tests/compose/*.yaml; do
    MSYS_NO_PATHCONV=1 OL_AUTH_ONE=x docker compose -f "$(winpath tests/compose)/$(basename "$file")" config -q
  done
else
  echo "test.sh: no docker compose, the generated files are not checked against the Compose specification" >&2
fi

{ printf 'window.MIGRATION_CASES = '; cat tests/migrations/cases.json; printf ';\n'; } > "$out/migrations.js"
{ printf 'window.CORECHECK_CASES = '; cat tests/corecheck/cases.json; printf ';\n'; } > "$out/corecheck.js"
{ printf 'window.INSTANCE_LANGUAGES = '; cat tests/instance/languages.json; printf ';\n'; } > "$out/languages.js"

# the format the core asks for, against the current schema (tests/schema)
if [ -n "${core:-}" ]; then
  version=$(sed -n 's/^const MinSchemaVersion = "\([0-9.]*\)"$/\1/p' "$core"/backend/internal/instance/*.go)
  printf "window.CORE_MIN_SCHEMA_VERSION = '%s';\n" "$version" > "$out/schema-version.js"
fi

dump tests/sourcetest "run.html$query" > "$out/result.html" 2> "$out/chrome.log" || true

# the log from <pre id="log">, HTML entities undone
sed -n '/<pre id="log">/,/<\/pre>/p' "$out/result.html" \
  | sed -e 's/.*<pre id="log">//' -e 's/<\/pre>.*//' -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&quot;/"/g' -e 's/&amp;/\&/g'
grep -q 'data-result="pass"' "$out/result.html"
