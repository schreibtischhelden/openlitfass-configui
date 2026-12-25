#!/bin/sh
# Stamps an assembled site for publication, so that a browser never mixes
# the files of two versions. GitHub Pages lets browsers keep every file for
# ten minutes; with fixed addresses a fresh index.html could meet older
# modules, an older style sheet or older page text from the cache.
#
#   scripts/stamp.sh <assembled site> [<published site>]
#
# What makes up a version moves to assets/m-<stamp>/, where <stamp> is a
# hash of the paths and contents of these files:
#
#   the modules         every .js file below assets/ that is not a library
#   assets/setup.js     the classic script that runs before the renderer
#   assets/configui.css the style sheet
#   content/            the Markdown files and menu.json: what the renderer
#                       fetches (README.md, header.md, footer.md, 404.md,
#                       pages/*.md)
#
# index.html loads the entry module, the modulepreload links, setup.js and
# the style sheet from there. The modules import each other by relative
# paths, so one address decides the version of all of them, also of those
# imported later with import(). setup.js sees from its own address that it
# is stamped and sends the renderer's requests for the Markdown files to
# content/ next to it. A publication that changes none of these files keeps
# the stamp and the caches.
#
# With the site as it is published now (a checkout of the branch "pages"),
# the directories of the versions that were the published one within the
# last $days days are copied over: an index.html from the cache, or a tab
# that was opened before, still finds the files it asks for.
# assets/modules.txt lists the versions, the newest first, one per line:
# the stamp and the last day it was the published version.
#
# STAMP_TODAY=YYYY-MM-DD sets the day of the run (for the test).
#
# Only the Pages workflow runs this. The preview and the tests use the
# sources as they are.
set -eu

site=${1:?usage: stamp.sh <assembled site> [<published site>]}
published=${2:-}
if [ -n "$published" ]; then
  # resolved here, before the change into the site
  if [ ! -d "$published" ]; then
    echo "stamp.sh: $published is not a directory" >&2
    exit 1
  fi
  published=$(cd "$published" && pwd)
fi
days=14
today=${STAMP_TODAY:-$(date -u +%Y-%m-%d)}
# libraries, which keep their addresses
fixed='^assets/(lib/|vendor/|m-[0-9a-f]+/)'

cd "$site"
scripts=$(find assets -type f -name '*.js' | LC_ALL=C sort | grep -vE "$fixed")
content=$(find . -maxdepth 2 -type f \( -name '*.md' -o -name 'menu*.json' \) | sed 's|^\./||' | LC_ALL=C sort | grep -E '^([^/]+|pages/[^/]+)$')
if [ ! -f assets/main.js ] || [ ! -f assets/setup.js ] || [ ! -f assets/configui.css ] || [ -z "$content" ]; then
  echo "stamp.sh: $site is not an assembled, unstamped site" >&2
  exit 1
fi
# shellcheck disable=SC2086 # one argument per path; the paths have no spaces
stamp=$(sha256sum $scripts assets/configui.css $content | sha256sum | cut -c1-12)
dir="assets/m-$stamp"

for file in $scripts assets/configui.css; do
  target="$dir/${file#assets/}"
  mkdir -p "$(dirname "$target")"
  mv "$file" "$target"
done
for file in $content; do
  mkdir -p "$(dirname "$dir/content/$file")"
  mv "$file" "$dir/content/$file"
done
find . -mindepth 1 -type d -empty -delete

# index.html: every file it loads that has moved
for file in $(grep -oE '(src|href)="assets/[^"]+\.(js|css)"' index.html | sed -E 's/^[a-z]+="(.*)"$/\1/'); do
  if [ -e "$dir/${file#assets/}" ]; then
    sed -i "s|\"$file\"|\"$dir/${file#assets/}\"|" index.html
  elif [ ! -e "$file" ]; then
    echo "stamp.sh: index.html loads $file, which is missing" >&2
    exit 1
  fi
done
for file in main.js setup.js configui.css; do
  if ! grep -qE "(src|href)=\"$dir/$file\"" index.html; then
    echo "stamp.sh: index.html does not load $dir/$file" >&2
    exit 1
  fi
done

# seconds since 1970 of a day
seconds() {
  date -u -d "$1" +%s
}

list="$stamp $today"
kept=0
if [ -n "$published" ] && [ -f "$published/assets/modules.txt" ]; then
  limit=$(($(seconds "$today") - days * 86400))
  # a line without a day is from the first version of this script
  while read -r old day; do
    case $old in
      "$stamp" | '') continue ;;
    esac
    if ! printf '%s' "$old" | grep -qxE '[0-9a-f]{12}'; then continue; fi
    day=${day:-$today}
    if ! printf '%s' "$day" | grep -qxE '[0-9]{4}-[0-9]{2}-[0-9]{2}'; then continue; fi
    if [ "$(seconds "$day")" -lt "$limit" ] || [ ! -d "$published/assets/m-$old" ]; then continue; fi
    cp -r "$published/assets/m-$old" assets/
    list="$list
$old $day"
    kept=$((kept + 1))
  done < "$published/assets/modules.txt"
fi
printf '%s\n' "$list" > assets/modules.txt
echo "stamped $(($(echo "$scripts" | wc -l) + $(echo "$content" | wc -l) + 1)) files as $dir, $kept earlier versions kept"
