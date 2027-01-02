# How it works

Build the configuration files of an
[openLitfass](https://openlitfass.org) instance in the browser, then put
them into your instance directory.

## Your data stays in the browser

The forms are never sent anywhere; the files are put together on the page.
Imported files are only read locally, and loading from a git repository only
downloads its files. Loaded files stay in this browser until you unload them.

## Load your instance

Load the configuration to edit it as a whole. Pick the instance folder (the
one with `instance.json`, `sources/` and `inbox/`), single files or a ZIP,
or load it from a public git repository on GitHub, Codeberg, GitLab, Forgejo
or Gitea.

Only the configuration and the pages are read: `instance.json`,
`categories.json`, `places.json`, `holidays.json`, `sources/*.json`,
`inbox/*.json`, `site/*.md`, `site/*.html`, the theme `site/css/theme.css`,
and `site/custom-script.js` (only to know whether the pages load it).

With an instance loaded:

- every form page works on the loaded files, and the source and inbox pages
  can pick one of them
- the category and place fields of sources and inbox events suggest the
  instance's categories and places, and warn about unknown ones
- the dates and exceptions of inbox events are checked against the day lists
  of `holidays.json`
- renaming a category, place id or day list offers to change it in every file
  that uses it; removing one tells you where it is still used
- an instance in the format of an older openLitfass version can be migrated;
  every change is listed before you confirm it

## Load from a git repository

Paste the repository's address as the browser shows it. An address that
points into a branch and folder loads that folder. The branch is filled in
from the address, also when its name contains a slash, and can be changed.

The repository is read straight from its server, which has to allow pages
from other sites to read it (CORS). GitHub, Codeberg and gitlab.com do; on
your own server, that is up to its operator. Changes are not written back:
download the ZIP and commit the files yourself.

## Edit a loaded file

The menu lists the loaded sources and single events; each opens its form.
Changes are kept in this browser as you make them. A file that was added or
changed is marked *changed*. *Discard changes* above the form takes a file
back to how it was loaded, *Remove … from the instance* takes it out; both
can be undone.

## What is checked

The files are checked for what openLitfass would refuse: a field it does not
know, such as a mistyped name, or a value it does not accept. The list names
the file, the field and what happens: openLitfass does not start, the fetch
run or the site build fails, or a source or inbox event is left out. Such a
field is kept in the file, not removed.

## Build a single file

1. Choose a page in the menu.
2. Fill in the form, or import an existing file to change it. The JSON below
   the form follows every change.
3. *Download* or *copy* the file.

| Page | What it builds |
|---|---|
| [Name and settings](?page=instance) | Name, texts, time zone, colour and links of the instance |
| [Categories](?page=categories) | Categories, their icons and groups |
| [Places](?page=places) | Place types and places for the tab “Orte” |
| [Holidays](?page=holidays) | Named day lists, such as holidays, for recurring inbox events |
| [Sources](?page=source) | An iCalendar, RSS, JSON, HTML or WordPress source with its field mapping and filters, or a preset of the core |
| [Single events](?page=inbox) | A single or recurring event added by hand |
| [Colours and logo](?page=theme) | All colours of the site for light and dark mode, with a preview and a contrast check |
| [Pages](?page=pages) | Pages in Markdown, such as the imprint and the privacy policy, with a preview |
| [Imprint and privacy](?page=legal) | German templates for the imprint and the privacy policy, built from a few fields |
| [Docker Compose](?page=compose) | A `compose.yaml` or `docker run` command to serve the instance yourself |

## Put the files into your instance

*Download all (ZIP)* gives you the whole loaded configuration in the folder
layout of the instance. Files you did not change come back exactly as they
were.

| File | Goes to |
|---|---|
| `instance.json` | the instance directory |
| `categories.json` | the instance directory |
| `places.json` | the instance directory |
| `holidays.json` | the instance directory |
| an inbox event | `inbox/<name>.json` |
| a source | `sources/<name>.json` |
| the theme | `site/css/theme.css` |
| a page | `site/<name>.html`, its text next to it in `site/<name>.md` |

The next `fetch` or `serve` run picks the files up. Changes to
`instance.json` need a restart of `serve`.

What each field means is described in the
[configuration reference](https://docs.openlitfass.org/?page=configuration).
