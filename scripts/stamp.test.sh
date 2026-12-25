#!/bin/sh
# Test of scripts/stamp.sh: assembles the site twice and stamps it the way
# .github/workflows/pages.yml does, from the root of the checkout with the
# published site as a relative path. No renderer checkout is needed: the
# assembly takes a few files from it, which a stand-in provides.
#
#   scripts/stamp.test.sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
failed=0

# check <what> <command…>: the command must succeed
check() {
  what=$1
  shift
  if "$@" >/dev/null 2>&1; then
    echo "ok   stamp: $what"
  else
    echo "FAIL stamp: $what"
    failed=1
  fi
}
refuses() {
  ! "$@"
}
lines() {
  [ "$(wc -l < "$1" | tr -d ' ')" = "$2" ]
}

editor=assets/vendor/markdown-pages-editor/markdown-pages-editor
mkdir -p "$tmp/renderer/$(dirname "$editor")" "$tmp/work"
touch "$tmp/renderer/markdown-pages.js" "$tmp/renderer/LICENSE" "$tmp/renderer/$editor.js" "$tmp/renderer/$editor.css"
# as in the workflow: the script by a relative path, the published site too
cd "$tmp/work"
mkdir scripts
cp "$root/scripts/stamp.sh" scripts/
assemble() {
  sh "$root/scripts/assemble.sh" "$tmp/renderer" "$1" >/dev/null 2>&1
}

# version A, the first publication
assemble "$tmp/a"
STAMP_TODAY=2026-01-01 scripts/stamp.sh "$tmp/a" >/dev/null
a=$(cut -d' ' -f1 "$tmp/a/assets/modules.txt")
grep -vE "(src|href)=\"assets/m-$a/" "$tmp/a/index.html" > "$tmp/a/unstamped.txt"
check 'the first version is listed with its day' grep -qx "$a 2026-01-01" "$tmp/a/assets/modules.txt"
check 'index.html loads the entry module from the stamp' grep -q "<script type=\"module\" src=\"assets/m-$a/main.js\">" "$tmp/a/index.html"
check 'index.html loads setup.js from the stamp' grep -q "<script src=\"assets/m-$a/setup.js\">" "$tmp/a/index.html"
check 'index.html loads the style sheet from the stamp' grep -q "href=\"assets/m-$a/configui.css\"" "$tmp/a/index.html"
check 'index.html preloads no unstamped module' refuses grep -qE 'rel="modulepreload" href="assets/[^m]' "$tmp/a/index.html"
check 'the Markdown pages are in the stamp' test -f "$tmp/a/assets/m-$a/content/pages/instance.md"
check 'the home page, the menu and the header are in the stamp' test -f "$tmp/a/assets/m-$a/content/README.md" -a -f "$tmp/a/assets/m-$a/content/menu.json" -a -f "$tmp/a/assets/m-$a/content/header.md"
check 'no unstamped copy is left' refuses test -e "$tmp/a/assets/main.js" -o -e "$tmp/a/assets/setup.js" -o -e "$tmp/a/assets/configui.css" -o -e "$tmp/a/pages" -o -e "$tmp/a/README.md"
check 'index.html loads the renderer from the stamp' grep -q "<script src=\"assets/m-$a/markdown-pages.js\">" "$tmp/a/index.html"
check 'index.html loads the editor of the renderer from the stamp' grep -q "<script src=\"assets/m-$a/$editor.js\">" "$tmp/a/index.html"
check 'the libraries of the renderer are next to it in the stamp' test -f "$tmp/a/assets/m-$a/$editor.css"
check 'index.html loads no unstamped script or style sheet' refuses grep -qE '(src|href)="[^"]*\.(js|css)"' "$tmp/a/unstamped.txt"
check 'the libraries of the modules are in the stamp, with their licence' test -f "$tmp/a/assets/m-$a/lib/jszip-3.10.1.min.js" -a -f "$tmp/a/assets/m-$a/lib/LICENSE-jszip.txt"
check 'the renderer and the libraries have no unstamped copy' refuses test -e "$tmp/a/markdown-pages.js" -o -e "$tmp/a/assets/vendor" -o -e "$tmp/a/assets/lib"
check 'icons and images keep their addresses' test -d "$tmp/a/assets/icons" -a -d "$tmp/a/assets/img"

# the same files again: the same stamp
assemble "$tmp/same"
STAMP_TODAY=2026-01-02 scripts/stamp.sh "$tmp/same" >/dev/null
check 'unchanged files keep the stamp' grep -qx "$a 2026-01-02" "$tmp/same/assets/modules.txt"

# version B changes a page text only; A is the published site, given as a
# relative path
assemble "$tmp/b"
echo 'changed' >> "$tmp/b/pages/instance.md"
cp -r "$tmp/a" .published
STAMP_TODAY=2026-01-10 scripts/stamp.sh "$tmp/b" .published >/dev/null
b=$(sed -n 1p "$tmp/b/assets/modules.txt" | cut -d' ' -f1)
check 'a changed page text changes the stamp' test "$a" != "$b"
check 'both versions are listed, the new one first' test "$(cat "$tmp/b/assets/modules.txt")" = "$b 2026-01-10
$a 2026-01-01"
check 'both directories are there' test -f "$tmp/b/assets/m-$a/main.js" -a -f "$tmp/b/assets/m-$b/main.js"
check 'index.html points to the new stamp' grep -q "src=\"assets/m-$b/main.js\"" "$tmp/b/index.html"

# version C changes a module and the style sheet, 14 and 15 days after A was
# last the published version
rm -rf .published
cp -r "$tmp/b" .published
for day in 15 16; do
  assemble "$tmp/c$day"
  echo '// changed' >> "$tmp/c$day/assets/shell.js"
  echo '/* changed */' >> "$tmp/c$day/assets/configui.css"
  STAMP_TODAY=2026-01-$day scripts/stamp.sh "$tmp/c$day" .published >/dev/null
done
check 'a version is kept on day 14' grep -qx "$a 2026-01-01" "$tmp/c15/assets/modules.txt"
check 'a version is dropped after 14 days' lines "$tmp/c16/assets/modules.txt" 2
check 'the dropped directory is gone, the newer one kept' test ! -e "$tmp/c16/assets/m-$a" -a -d "$tmp/c16/assets/m-$b"

# a list of the first version of the script: stamps without a day
rm -rf .published
cp -r "$tmp/a" .published
echo "$a" > .published/assets/modules.txt
assemble "$tmp/d"
echo '// changed' >> "$tmp/d/assets/shell.js"
STAMP_TODAY=2026-03-01 scripts/stamp.sh "$tmp/d" .published >/dev/null
check 'a stamp without a day counts from the day of the run' grep -qx "$a 2026-03-01" "$tmp/d/assets/modules.txt"

# what must stop the script
assemble "$tmp/e"
check 'a published site that is no directory stops the script' refuses scripts/stamp.sh "$tmp/e" nowhere
check 'a site that is stamped already stops the script' refuses scripts/stamp.sh "$tmp/a"
assemble "$tmp/f"
sed -i 's|assets/pages.js|assets/gone.js|' "$tmp/f/index.html"
check 'a missing file in index.html stops the script' refuses scripts/stamp.sh "$tmp/f"

exit $failed
