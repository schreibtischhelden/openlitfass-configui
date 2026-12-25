# openLitfass config UI

Source of the config UI at <https://config.openlitfass.org> for
[openLitfass](https://github.com/schreibtischhelden/openlitfass), the
self-hosted static events calendar: forms that build an instance's
configuration files in the browser.

Like the [documentation](https://github.com/schreibtischhelden/openlitfass-docs),
this repository holds only the content. The pages are Markdown, rendered in
the browser by
[markdown-pages.js](https://github.com/schreibtischhelden/markdown-pages.js);
the modules in `assets/` build the forms of the config files from a schema
([docs/schema.md](docs/schema.md)) and turn them into JSON files. Nothing is sent to a
server. The site loads its code only from itself; the only requests to
other hosts are those of *Load from a git repository*, to the server the
user names (hence `connect-src 'self' https:` in the Content Security
Policy).

## Layout

```
site/
  README.md            start page
  pages/<name>.md      one page per config file, reachable as ?page=<name>
  header.md            sidebar: logo, navigation
  menu.json            menu entries, grouped by task
  footer.md            footer
  404.md               shown for an unknown ?page=
  index.html           page shell with the Content Security Policy
  404.html             GitHub Pages' page for unknown paths
  assets/
    setup.js           renderer options, saved theme, mark on rendered regions (classic script)
    main.js            entry module: wires the modules below to the renderer
    shell.js           menu toggle, theme switch, page title and group line
    migrations.js      migrations: one step per core version with a new format
    workspace.js       the loaded instance: read, keep, rename, ZIP
    instancefiles.js   the paths of an instance: where a file belongs
    references.js      categories, places and day lists named across files
    daylists.js        the day lists of holidays.json
    instanceschema.js  the schema an instance is edited and checked with
    instancecheck.js   the problems of a loaded instance
    corecheck.js       what the core refuses in the files of an instance
    messages.js        the words of a problem and the place of its field
    schema/            keys, types and form fields of the instance files and of the
                       Compose, Legal and theme pages, see docs/schema.md
    form/              builds the form of a page from the schema, see docs/schema.md;
                       form/controls/ holds one file per control
    form/plaindraft.js the draft of a page without a file of the core
    texts/             the texts of the forms built from the schema
    openinghours.js    opening_hours as the core reads it
    days.js            dates and day patterns as the core reads them
    repo.js            load from a git repository: presets, plugin loader
    hosts/<type>.js    one plugin per hosting API (github, forgejo, gitlab)
    hosts/folders.js   the folder walk forgejo and gitlab share
    pages.js           which modules a page needs; imports them on that page only
    kinds/<kind>/      one folder per kind of config file (instance, categories,
                       places, holidays, inbox, source):
      rules.js         what the form reports about a file besides the schema (no DOM)
      page.js          the page spec, made by schemaPage of form/page.js
    formfields.js      reads inputs by name, suggestions, fields that follow others
    listitems.js       the entries of a list (no DOM)
    pageshell.js       sets up a page that edits one file, from its spec
    pagestate.js       … the file it is bound to and the object of the forms
    pagebar.js         … the bar above the form: remove, discard, import
    notice.js          what was removed or discarded, with "Undo"
    menu/              the loaded files as a tree in the menu, its data without DOM
    originals.js       what changed files were when they were loaded (no DOM)
    pageoutput.js      … the result of such a file: download, copy, import
    resultbar.js       … the bar at the bottom of the form pages: status, problems, preview
    resulttext.js      … the words of that bar; no DOM
    pagefile.js        … the text of the file, import, start file (no DOM)
    drafts.js          what the pages keep in localStorage
    instancerefs.js    categories, places and day lists of the loaded instance
    missingrefs.js     references that point nowhere, files that use a name (no DOM)
    workspaceui/       the start page: load an instance, and its overview with the problems
    sitepages/         the Pages page: editor, HTML frame and check of site/<name>.html
    legal/             the Legal page: imprint and privacy policy from a few fields
    composegen.js      compose generator: compose.yaml, .env and docker run
    composeform.js     the Compose page: form, draft, results
    openlitfass/       the openLitfass release it pins (kept up by Dependabot)
    configui.css       layout and colours
    img/               icons
    lib/               JSZip (loaded only for ZIP files), with its licence
    iconpicker.js      icon picker with German search words
    theme.js           reading and writing theme.css, contrast of its pairs
    themetokens.js     the colour tokens, roles and pairs of the core
    colour.js          reading, mixing and comparing colours
    themeform.js       the page Colours and logo: colour fields, contrast table
    themepreview.js    its preview of the calendar
    sourcetest.js      test mode of the page Sources: the entry module
    sourcetest/        the core's evaluation in JS, one module per Go file or package:
      run.js             a source config run against a sample
      sources/           sources: HTML, JSON, RSS, iCalendar, filters
      mapping/           mapping: paths, rules, price, date ranges, BuildEvent
      config/            config: presets
      model/             model: the event as the core writes it
      htmlsel/           htmlsel: CSS selectors
      textclean/         textclean: plain text and safe links
      regexp/            regexp: RE2 syntax translated to RegExp
      time/              time: layouts and time zones
      strings.js, strconv.js, fmt.js, html.js   the Go functions of those names
    icons/             Tabler Icons index (outline, no brands), with its licence
docs/schema.md         the schema: format, how to regenerate
scripts/
  assemble.sh          renderer + site/ → finished site
  stamp.sh             moves what makes up a version of the finished site to a directory named after its content
  stamp.test.sh        test of stamp.sh, called as the Pages workflow calls it
  preview.sh           local preview at http://localhost:8001 (Docker)
  build-icon-index.mjs builds site/assets/icons/ from @tabler/icons
  renderer-ref.sh      prints the markdown-pages.js release pinned in package.json
  check.sh             format, lint, types and tests: the check before a commit
  schema.sh            writes the generated part of the schema from the core
  test.sh              tests of the source test mode (headless Chrome, Go)
tests/sourcetest/      unit tests per module of the test mode, parity cases and the Go harness
tests/migrations/      instances before and after each migration step
tests/instance/        the instance.json form; parity of its limits and languages in the schema with the core
tests/form/            the form builder: every control, checks, sections, conditions
tests/forms/           unit tests of what all pages share: list entries, the file of a page, references
tests/kinds/           unit tests of the kinds of files: rules and values of each form
tests/pages/           unit tests of the Pages, Legal and start page logic
tests/tree/            unit tests of the menu tree and the loaded state of files
tests/corecheck/       what the core refuses in a loaded instance: cases and the Go harness
tests/schema/          the schema: resolving, completeness, loading and saving, parity with the core's structs
tests/docs/            the field reference of docs.openlitfass.org against the schema
tests/theme/           colours of the theme form; parity with the core's tokens.css
tests/tokens/          design tokens of the stylesheet; parity with the core's tokens.css
tests/workspace/       pure parts of the loaded instance, git host listings
package.json           pins the markdown-pages.js release and the check tools (not an npm package)
biome.json             formatter and linter
tsconfig*.json         type check of the JavaScript
types/                 globals the type check does not know
.github/
  dependabot.yml       updates that pin and the actions
  workflows/pages.yml  check on pull requests, publish from main
  workflows/docs.yml   field reference of the docs against the schema
  workflows/dependabot-automerge.yml
```

The scripts in `assets/` are ES modules without a build step: `index.html`
loads `assets/main.js`, which imports the others (named exports, full
relative paths) and calls them when the renderer announces a rendered
region with the event `mdp:rendered`. The renderer does not wait for the
modules, so `setup.js` marks each rendered region (`data-cfg-rendered`) and
`main.js` sets up the regions that were rendered before it ran. A module does nothing when it is
imported, so the tests import the same files. Two things stay classic
scripts: the renderer, and `setup.js`, which has to run before the first
paint. `index.html` lists the modules every page needs as `modulepreload`
links, so that they load at once; add such a module there. The modules of
a single page are not listed: `assets/pages.js` imports them on that page
only (`import()`), as `assets/repo.js` does with the plugins in
`assets/hosts/`.

A module is named after what it holds. Logic that needs no page (the value
of a field in the file, what a form reports about a file) lives in modules
without DOM code, marked “No DOM” in their header, and has unit tests. To
change one page, change the files of its folder. How a new field of the core
gets its input: [docs/schema.md](docs/schema.md#a-new-field-of-the-core).

## Editing

- Write in British English. Field names and JSON keys are those of
  openLitfass; keep German example values as they are.
- The rendered HTML is sanitised with DOMPurify, and the Content Security
  Policy in `index.html` allows scripts from this site only. Put behaviour
  into the modules in `assets/`, not into the Markdown.

## Preview

```sh
scripts/preview.sh
```

clones the markdown-pages.js release pinned in `package.json` into
`.renderer/` (again when the pin changes), assembles the site into `.preview/` and serves it with nginx in Docker.
After editing, `scripts/preview.sh assemble` refreshes `.preview/` while the
server keeps running.

## Checks

```sh
scripts/check.sh ../openlitfass
```

runs the checks that the Pages workflow runs on every pull request: format and
lint with [Biome](https://biomejs.dev/), the type check of the JavaScript
with `tsc` (`checkJs`) and the tests below. Without Node the tools run in
Docker; `scripts/check.sh format` writes the format and the safe lint fixes,
`scripts/check.sh clean` removes the Docker volume. The tools are pinned
devDependencies of `package.json`; `site/` ships as it is, without a build
step.

The size and complexity rules (800 lines per file, 60 per function, cognitive
complexity 20, five parameters) apply to new code; older places carry a
`biome-ignore` comment until they are shortened.

## Tests

```sh
scripts/test.sh ../openlitfass
```

runs the unit tests of the source test mode (`site/assets/sourcetest.js`)
in headless Chrome and the parity tests: the cases in
`tests/sourcetest/cases.json` go through the core's Go code and the test
mode must give the same events. Without an argument only the unit tests
run. It needs Chrome or Chromium (`CHROME=<path>`) and Go, or Docker for the
official Go image. The test files in `tests/` are ES modules that import
the modules of `site/assets/`; `tests/sourcetest/run.html` loads them. When
the core changes how it reads sources, change
the module of `site/assets/sourcetest/` named after the Go file to match;
the check on pull requests fails until it does.

The compose generator (`site/assets/composegen.js`) is checked by the same
run: its unit tests, `docker compose config` on the files in `tests/compose/`
(validation against the Compose specification) and, with a checkout, the
parity of its `OL_` variables with the core. The unit tests also compare these
variables with the schema of `instance.json`, in both directions.

With a checkout, the tests also compare the keys and types of the core's
config structs with the schema, and they fail for a key without an entry in
`schema/fields/<kind>.js`. A key that deliberately has no input says so there
(`input: false`), with the reason
([docs/schema.md](docs/schema.md#a-new-field-of-the-core)).

The colours are compared in the same way: a colour token that the core's
`web/css/tokens.css` gains, drops or changes makes the tests fail until
`site/assets/themetokens.js` follows (its header says what to add).

The check of a loaded instance (`site/assets/corecheck.js`) reports what the
core refuses: fields it does not know, values of the wrong type and values
its loaders reject. It is held to the core in two ways. The field list in
`site/assets/schema/core/` is generated from the core's structs; when they
change, the tests fail until `scripts/schema.sh ../openlitfass` has written
it again ([docs/schema.md](docs/schema.md)). Every case in `tests/corecheck/cases.json` is an instance that the
core's loaders and the check must both accept or both refuse; a new rule in
the core gets a case there and the rule in `corecheck.js`.

### The field reference of the docs

```sh
scripts/test.sh ../openlitfass ../openlitfass-docs
```

also reads the tables of the documentation pages and compares them with the
schema ([docs/schema.md](docs/schema.md)). `tests/docs/list.js` names the
table that documents each kind of file and object, and the keys that have no
row, each with its reason.

- Checked: every key of an object with a table of its own is named, and no row
  names a key the schema does not have. Also `required`, the default and the
  `OL_` variable, where a table has a column for them.
- Not checked: keys described in prose, such as `{ "lat": …, "lng": … }`,
  objects without a table, and whether a sentence is right.

The workflow `docs.yml` runs it against the `main` branch of the docs. It is
not required for merging: a new field of the core must not block the config UI
until the docs name it.

A difference that waits for the docs of a core release goes into `PENDING` in
`tests/docs/list.js`: it passes, and the test names it, until the docs have it;
then the check fails and the entry is removed.

When openlitfass-docs PR 121 is merged: empty the pending list in `tests/docs/`
the same hour ([#156](https://github.com/schreibtischhelden/openlitfass-configui/issues/156)).

## Migrations

`schemaVersion` in `instance.json` names the core version whose format the
whole instance follows, the theme included (missing: 0.15.0). The core migrates
an older instance in memory, writes nothing to it and logs an error on every
run; it stops for a newer or an invalid version. When a core release changes the
format, append a step to `STEPS` in `site/assets/migrations.js` and a case
to `tests/migrations/cases.json`; the parity tests fail while the core asks
for a version without a step. The core has the same steps and runs the same
cases. Steps are never removed, so that an instance
can jump several versions. Publish the config UI together with that release.

Loading an instance in an older format asks whether to update it or to keep
the format. A kept instance is edited and checked with the schema of its
format ([docs/schema.md](docs/schema.md#which-version-is-used)), and the page
of the colours is read-only.

## Publishing

`.github/workflows/pages.yml` checks out the markdown-pages.js release
pinned in `package.json`, runs `scripts/check.sh` against the core's main
branch, assembles the site, stamps it and checks that every file
`index.html` loads is there (job `build`). On a push to `main`, daily and when run by hand
it then pushes the result to the branch `pages`, served by GitHub Pages at
`config.openlitfass.org`. On pull requests only `build` runs.

GitHub Pages lets browsers keep every file for ten minutes. With fixed
addresses a browser could combine a fresh `index.html` with older modules,
an older style sheet or older page text from its cache after a publication,
and the page lost its forms or looked broken. `scripts/stamp.sh` therefore
moves what makes up a version of the assembled site to `assets/m-<stamp>/`,
where the stamp is a hash of the paths and contents of these files:

- the modules, `assets/setup.js` and `assets/configui.css`: `index.html`
  loads the entry module, the `modulepreload` links, `setup.js` and the
  style sheet from there. `assets/lib/` moves with the modules; the module
  that needs a library loads it relative to its own address. The modules import each other by relative paths,
  `import()` included, so that one address decides the version of all of
  them.
- the Markdown files and `menu.json`, in `content/` of that directory. The
  renderer asks for them next to `index.html`; `setup.js` sees from its own
  address that it is stamped and sends these requests to `content/`.
- the renderer: `markdown-pages.js` and, in `assets/vendor/` next to it,
  the libraries it loads relative to its own address. `index.html` loads
  the renderer and its editor from there.

The sources need no change, and the preview and the tests use them
unstamped. A publication that changes none of these files keeps the stamp.
The directory of every version that was the published one within the last
14 days stays published, so a page from the cache or a tab opened earlier
still finds its files. `assets/modules.txt` lists the versions, the newest
first: the stamp and the last day it was the published version. The
icons, images, source presets and the pinned `Dockerfile` (`assets/icons/`,
`assets/img/`, `assets/presets/`, `assets/openlitfass/`) keep their
addresses: they are data that the page reads, an older or newer copy of
them breaks nothing, and `404.html` and the favicon links need fixed
addresses.
`scripts/stamp.test.sh`, part of `scripts/check.sh`, runs the script the way
the workflow does.

Dependabot opens a pull request when markdown-pages.js has a new release
(and for new versions of the actions). `dependabot-automerge.yml` turns on
auto-merge for it except for major updates, so it is merged once `build` is
green. Such a merge does not start a push run, so the daily run publishes it.

## Licence

MIT, see [LICENSE](LICENSE). markdown-pages.js and its libraries keep their
own licences, which are published with the site. [JSZip](https://github.com/Stuk/jszip)
3.10.1 in `site/assets/lib/` is used under its MIT licence
(`LICENSE-jszip.txt`, dual MIT/GPLv3). The icon index in `site/assets/icons/`
is built from [Tabler Icons](https://github.com/tabler/tabler-icons) 3.52.0
(MIT, `LICENSE-tabler-icons.txt`); brand icons are left out.

## Updating the icons

`scripts/build-icon-index.mjs` rebuilds the index from an unpacked
`@tabler/icons` package; its header shows how to run it in Docker. Commit
the result: neither the build nor the browser fetch icons from elsewhere.
