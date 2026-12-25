#!/bin/sh
# Stamps an assembled site for publication, so that a browser never mixes
# the modules of two versions. GitHub Pages lets browsers keep every file
# for ten minutes; with fixed addresses a fresh index.html or module could
# import older modules from the cache, and the page lost its forms.
#
#   scripts/stamp.sh <assembled site> [<published site>]
#
# The modules (every .js file below assets/ that is not a classic script)
# move to assets/m-<stamp>/, where <stamp> is a hash of their paths and
# contents, and index.html loads them from there. The modules import each
# other by relative paths, so one address in index.html decides the version
# of all of them, also of those imported later with import(). A publication
# that changes no module keeps the stamp and the caches.
#
# With the site as it is published now (a checkout of the branch "pages"),
# the module directories of the last $keep stamps are copied over: an
# index.html from the cache, or a tab that was opened before, still finds
# the modules it asks for.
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
keep=5
# classic scripts and libraries, which keep their addresses
classic='^assets/(setup\.js$|lib/|vendor/|m-[0-9a-f]+/)'

cd "$site"
modules=$(find assets -type f -name '*.js' | LC_ALL=C sort | grep -vE "$classic")
if [ -z "$modules" ]; then
  echo "stamp.sh: no modules in $site/assets" >&2
  exit 1
fi
# shellcheck disable=SC2086 # one argument per path; the paths have no spaces
stamp=$(sha256sum $modules | sha256sum | cut -c1-12)
dir="assets/m-$stamp"

for file in $modules; do
  target="$dir/${file#assets/}"
  mkdir -p "$(dirname "$target")"
  mv "$file" "$target"
done
find assets -type d -empty -delete

# index.html: the entry module and the modulepreload links
for file in $(grep -oE '(src|href)="assets/[^"]+\.js"' index.html | sed -E 's/^[a-z]+="(.*)"$/\1/'); do
  if [ -e "$dir/${file#assets/}" ]; then
    sed -i "s|\"$file\"|\"$dir/${file#assets/}\"|" index.html
  elif [ ! -e "$file" ]; then
    echo "stamp.sh: index.html loads $file, which is missing" >&2
    exit 1
  fi
done
if ! grep -q "<script type=\"module\" src=\"$dir/" index.html; then
  echo "stamp.sh: index.html loads no module from $dir" >&2
  exit 1
fi

# assets/modules.txt lists the stamps of the site, the newest first
list=$stamp
if [ -n "$published" ] && [ -f "$published/assets/modules.txt" ]; then
  for old in $(grep -xE '[0-9a-f]{12}' "$published/assets/modules.txt" | grep -vx "$stamp" | head -n "$keep"); do
    if [ -d "$published/assets/m-$old" ]; then
      cp -r "$published/assets/m-$old" assets/
      list="$list $old"
    fi
  done
fi
# shellcheck disable=SC2086 # one line per stamp
printf '%s\n' $list > assets/modules.txt
echo "stamped $(echo "$modules" | wc -l | tr -d ' ') modules as $dir, $(($(echo "$list" | wc -w) - 1)) earlier versions kept"
