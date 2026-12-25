# The schema of the instance files

The schema describes every key of the JSON files of an instance once: its
type, its form control, its limits and its texts. The check of a loaded
instance (`site/assets/corecheck.js`) reads the keys and types from it, except
for `holidays`, which it does not check yet. The
forms do not use it yet: each kind of file moves over with its page and is
marked `migrated: true` then.

There are six kinds of file: `categories`, `holidays`, `inbox`, `instance`,
`places` and `source`.

## The parts

| File in `site/assets/` | Holds | Written |
|---|---|---|
| `schema/core/<version>.js` | `CORE_SCHEMA`: keys and types per kind; `CORE_REF`: the core ref they are from | by `scripts/schema.sh`, never by hand |
| `schema/fields/<kind>.js` | the additions: control, section, limits, conditions | by hand |
| `texts/en/<kind>.js` | labels, hints, examples | by hand |
| `schema/resolve.js` | joins the generated part and the additions | – |
| `texts/t.js` | `t(key, params)` and `textKey(textKeys, part)` | – |

`<version>` is the version of the instance format (`schemaVersion`), not of
every core release. The notation of the generated part is described in
`tests/corecheck/schema_walk_test.go`.

## Regenerate the core part

```sh
scripts/schema.sh ../openlitfass
```

writes `schema/core/<version>.js` from the working tree of a core checkout,
which must be at `main`. Do this when `scripts/test.sh ../openlitfass` reports
that the generated part differs, then add an entry and a label for each new key.

```sh
scripts/schema.sh -o /tmp/schema.js ../openlitfass v0.15.0
```

generates from a tag, branch or commit; `-o` writes to another file. A core
from before 0.16.0 has no format version, its file is called `none.js`. The
script needs Go or Docker and leaves the core checkout unchanged.

## The additions of a kind

```js
export const categories = {
	migrated: true,
	file: 'categories.json',
	keyOrder: ['fallback', 'categories'],
	sections: [{ id: 'categories', open: true }, { id: 'fallback', open: true }],
	fields: {
		categories: {
			section: 'categories',
			control: 'list',
			required: true,
			item: {
				fields: {
					name: { control: 'text', required: true, unique: true },
					// icon, group, familyFriendly
				},
			},
		},
		fallback: { section: 'fallback', control: 'text', required: true, suggest: 'categories' },
	},
};
```

| Property | Meaning |
|---|---|
| `migrated` | whether the page of this kind is built from the schema; only then is the kind checked for completeness |
| `file` | the path of the file, or a function that makes it from the content |
| `sections` | the sections of the page in their order: `id`, `open` (starts open), `when` |
| `fields` | one entry per key, in display order |
| `root` | instead of `fields`: the entry of the file itself when it is a map (`holidays.json`) |
| `keyOrder` | order of the keys in the saved file, where it differs from the display order; keys it does not name follow |

## An entry

| Property | Meaning |
|---|---|
| `control` | see below |
| `section` | id of the section; required for the keys of the file itself and for those of an `item` with `sections`; entries below them are in the same one |
| `required` | always written; an empty value is an error |
| `unique` | in the `item` of a list: no two entries have the same value |
| `min`, `max`, `maxLength`, `pattern`, `step` | limits |
| `default` | the default of the core; shown, not written to a new file |
| `choices` | allowed values of `select` and `choices` |
| `suggest` | suggestions: `categories`, `places`, `dayLists` or `timezones` |
| `when` | `{ key: 'type', in: ['json'] }`: shown only when that key, of the same object or of the file, has one of the values; in a list, all conditions must hold |
| `env` | the `OL_` variable that overrides the key |
| `fields` | with `control: 'object'`: the entries below it |
| `item` | with `control: 'list'`: `{ fields, sections, keyOrder }` for each element; `sections` and `keyOrder` are optional and work as for the file |
| `key`, `value` | the entry of the names (optional) and of the values of a `map` |
| `keyOrder` | as above, for the keys in `fields` |
| `short` | for a type that also takes a plain text: the key that is written as that text when it is the only one set |
| `input: false` | no input; `why` gives the reason, `keep: 'file'` keeps the value of the loaded file |
| `deprecated` | shown only when the loaded file has the key |
| `widget` | with `control: 'custom'`: the name of a widget the page registers |
| `text` | a text key shared with other entries, see [Texts](#texts) |

| Control | For the type |
|---|---|
| `text`, `textarea`, `select`, `colour` | text |
| `number` | number |
| `checkbox` | true or false |
| `lines` (one per line), `choices` (checkboxes), `icon` | list of texts; `lines` also of whole numbers |
| `object` | object with fixed keys |
| `list` | list of objects |
| `map` | object with free keys |
| `custom` | any; when the type has fixed keys below it, they need entries too |

Annotate an entry that is defined on its own with
`/** @type {import('../resolve.js').Entry} */`, so that the type check
finds misspelt properties.

## The resolved schema

`resolve(kind, CORE_SCHEMA[kind], additions)` returns
`{ kind, migrated, file, sections, root, ignored }`. `root` describes the file
itself. For a file with fixed keys its control is `object` and the keys are in
`root.fields`. An `item` is a description too, with the control `object` and its
`sections`. A description has the properties of its entry, with these
differences:

| Property | Meaning |
|---|---|
| `path` | the JSON path, `*` for each element of a list or map: `categories.*.name` |
| `type` | the node of the generated part |
| `textKeys` | the text keys, the own one first, then the shared one; replaces `text` |
| `when` | always a list |
| `keyOrder` | complete: every key of the object |

A key without an entry has a description without `control` and without
`input: false`. `ignored` lists paths of the additions that the generated part
does not have; for the current format they are mistakes.

## Texts

The key of a text is the kind, the path and the part:
`categories.categories.*.name.label`. Parts are `label` (required for every
entry with an input), `hint` and `example`; a list or a widget can have more, such
as `add`. The names of a map have the path `<map>.key`.

Sections have `<kind>.section.<id>.title` (required), `.intro` and `.empty`: what
the section is for, shown while it is closed and holds no value. The sections of
an `item` have the path of the element before them:
`places.places.*.section.<id>.title`.

Entries that share texts name a common key: with `text: 'source.rule'`, the
hint of `mapping.title.path` is `source.mapping.title.path.hint` or, if there is
no such text, `source.rule.path.hint`.

```js
const key = textKey(field.textKeys, 'hint'); // '' if there is none
if (key) hint.textContent = t(key);
```

## Versions of the format

There is one schema per format version, not per core release: keys the core
adds without a new format join the current schema. `schema/versions.js` lists
them, newest last:

| `id` | For instances | Generated part |
|---|---|---|
| `none` | up to 0.15.x, without `schemaVersion` | frozen at `v0.15.0` |
| `0.16.0` | current | follows core `main` |

```js
const loaded = await load('none'); // older versions are loaded on demand
loaded.schema('source'); // the resolved schema of a kind
CORE.fields('source', obj, loaded.core); // the field check against that version
```

`CORE.file` and `CORE.source` take `loaded.core` as `ctx.schema`. Without it,
the check uses the current schema. The rules for values are always those of the
current core.

The additions are written once, for the current version. For an older one,
entries for keys its generated part does not have are left out (they are listed
in `ignored`), and `schema/overrides/<version>.js` replaces what differs: per
kind, the keys of the file, with `fields`, `item`, `key` and `value` for the
entries below them. `tests/schema/` checks that the overrides name only keys of
their version.

### A new format version

The parity run fails once the core asks for a format that the current schema
does not have (`instance.MinSchemaVersion`). Then, with `<old>` the current
format and `<new>` the one the core asks for:

1. Freeze the old file: generate it once more from the last tag of the old
   format and commit it. It is not generated again after that.

   ```sh
   scripts/schema.sh -o site/assets/schema/core/<old>.js ../openlitfass <tag>
   ```

2. Generate the new file from core `main`:
   `scripts/schema.sh ../openlitfass`.
3. Add the step to `STEPS` in `site/assets/migrations.js` and a case to
   `tests/migrations/cases.json`.
4. Add `schema/overrides/<old>.js` with what differs for the old format. A key
   the new format removes moves its entry from `schema/fields/` to this file.
5. In `schema/versions.js`, add `<new>` to `VERSIONS`, import its file as
   `CURRENT_SCHEMA`, and let `<old>` load its file and overrides on demand.
   Point `tests/schema/unit.js` to the new file.

## Tests

`tests/schema/` checks, for every migrated kind, that each key has an entry
with an input or a reason, that no entry lacks its key in the core, that
controls fit the types, that labels, sections and widgets exist and that every
text of a section belongs to one. With a core checkout,
`scripts/test.sh` also compares the generated part with a fresh one.

With a docs checkout as second argument, `scripts/test.sh` also checks the
field reference of docs.openlitfass.org against the schema (`tests/docs/`, see
[the README](../README.md#the-field-reference-of-the-docs)). A kind marked
`migrated` is checked for `required`, the defaults and the variables too.
