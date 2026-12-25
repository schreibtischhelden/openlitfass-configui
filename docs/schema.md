# The schema of the instance files

The schema describes every key of the JSON files of an instance once: its
type, its form control, its limits and its texts. The check of a loaded
instance (`site/assets/corecheck.js`) reads the keys and types from it, and the
forms are built from it.

There are six kinds of file: `categories`, `holidays`, `inbox`, `instance`,
`places` and `source`. The pages Docker Compose, Colours and logo, and Imprint and
privacy have a form in the same format, but no file of the core: see
[Kinds without a file of the core](#kinds-without-a-file-of-the-core).

## The parts

| File in `site/assets/` | Holds | Written |
|---|---|---|
| `schema/core/<version>.js` | `CORE_SCHEMA`: keys and types per kind; `CORE_REF`: the core ref they are from | by `scripts/schema.sh`, never by hand |
| `schema/fields/<kind>.js` | the additions: control, section, limits, conditions | by hand |
| `texts/en/<kind>.js` | labels, hints, examples | by hand |
| `schema/pagekinds.js` | `PAGE_KINDS`: the kinds without a file of the core | by hand |
| `schema/variables.js` | the `OL_` variables of the Docker Compose page, taken from `fields/instance.js` | by hand |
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
that the generated part differs, then go on with
[A new field of the core](#a-new-field-of-the-core).

```sh
scripts/schema.sh -o /tmp/schema.js ../openlitfass v0.15.0
```

generates from a tag, branch or commit; `-o` writes to another file. A core
from before 0.16.0 has no format version, its file is called `none.js`. The
script needs Go or Docker and leaves the core checkout unchanged.

## A new field of the core

1. Run `scripts/schema.sh ../openlitfass`. The generated part gains the key;
   `scripts/check.sh ../openlitfass` now fails with `<path>: no entry`.
2. Add its entry to `site/assets/schema/fields/<kind>.js`, at the place where the
   form shows it. For a key without an input, write `input: false` with `why`.
3. Add its `label`, and a `hint` where one prevents an error, to
   `site/assets/texts/en/<kind>.js`.
4. Add what one field cannot say to `kinds/<kind>/rules.js`. If the core refuses
   values, add the rule to `corecheck.js` and a case to
   `tests/corecheck/cases.json`.
5. Run `scripts/test.sh ../openlitfass ../openlitfass-docs`. If the docs do not
   name the key yet, add it to `PENDING` in `tests/docs/list.js`.

A key the core drops leaves the generated part in step 1; the test then names the
entry to remove.

## The additions of a kind

```js
export const categories = {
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
| `file` | the path of the file, or a function that makes it from the content |
| `sections` | the sections of the page in their order: `id`, `open` (starts open), `when` |
| `fields` | one entry per key, in display order |
| `root` | instead of `fields`: the entry of the file itself when it is a map (`holidays.json`) |
| `keyOrder` | order of the keys in a new file, where it differs from the display order; keys it does not name follow |

## An entry

| Property | Meaning |
|---|---|
| `control` | see below |
| `section` | id of the section; required for the keys of the file itself and for those of an `item` with `sections`; entries below them are in the same one |
| `required` | always written; an empty value is an error |
| `unique` | in the `item` of a list: no two entries have the same value |
| `min`, `max`, `maxLength`, `pattern`, `step` | limits |
| `format` | with `control: 'text'`: `date`, `time`, `url`, `email` or `tel` for the matching input of the browser |
| `raw` | spaces at the ends of a text are kept |
| `zeroUnset` | the core reads 0 as "not set"; the check of a loaded instance accepts it although it is below `min`, and so does the form |
| `commas` | with `control: 'lines'`: shown comma-separated; a comma ends an entry, as a new line does |
| `default` | the default of the core; shown, not written to a new file |
| `choices` | allowed values of `select` and `choices` |
| `anyCase` | the core takes the `choices` in any case and with spaces around them; the value of the file stays as it is |
| `suggest` | suggestions: `categories`, `places`, `dayLists`, `timezones`, or `placeTypes` and `stepVariables`, which their pages give |
| `when` | `{ key: 'type', in: ['json'] }`: shown only when that key, of the same object or of the file, has one of the values, with `{ key: 'weekdays', filled: true }` any value, or with `filled: false` none; in a list, all conditions must hold. With `keep: true`, a value that this condition hid in the loaded file as well stays as loaded (the overrides of a preset) |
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
| `hours` | text in opening_hours syntax: edited as rows of weekdays and times, or as text where the rows cannot show it |
| `number` | number |
| `checkbox` | true or false |
| `lines` (one per line), `choices` (checkboxes), `icon` | list of texts; `lines` also of whole numbers |
| `object` | object with fixed keys |
| `list` | list of objects |
| `map` | object with free keys |
| `members` | object with many fixed keys, each an object, of which a file has a few: edited like a map, with a select of the keys. Its texts are `<path>.key.*`; `error.required` of a key says what an empty one lacks |
| `custom` | any; when the type has fixed keys below it, they need entries too |

Annotate an entry that is defined on its own with
`/** @type {import('../resolve.js').Entry} */`, so that the type check
finds misspelt properties.

## The resolved schema

`resolve(kind, CORE_SCHEMA[kind], additions)` returns
`{ kind, file, sections, root, ignored }`. `root` describes the file
itself. For a file with fixed keys its control is `object` and the keys are in
`root.fields`. An `item` is a description too, with the control `object` and its
`sections`. A description has the properties of its entry, with these
differences:

| Property | Meaning |
|---|---|
| `path` | the JSON path, `*` for each element of a list or map: `categories.*.name` |
| `type` | the node of the generated part |
| `textKeys` | the text keys, the own one first, then the shared ones; replaces `text` |
| `when` | always a list |
| `keyOrder` | complete: every key of the object |

A key without an entry has a description without `control` and without
`input: false`. `ignored` lists paths of the additions that the generated part
does not have; for the current format they are mistakes.

## Texts

The key of a text is the kind, the path and the part:
`categories.categories.*.name.label`. Parts are `label` (required for every
entry with an input), `hint` and `example`; more parts are
listed under [Fields](#fields). The names of a map have the path `<map>.key`.

Sections have `<kind>.section.<id>.title` (required), `.intro` (one sentence,
before the fields) with `.docs` and `.docsPage` (the text of the link after it
and the page of docs.openlitfass.org it opens, such as `categories`) and
`.empty`: what
the section is for, shown while it is closed and holds no value. The sections of
an `item` have the path of the element before them:
`places.places.*.section.<id>.title`.

Entries that share texts name a common key: with `text: 'source.rule'`, the
hint of `mapping.title.path` is `source.mapping.title.path.hint` or, if there is
no such text, `source.rule.path.hint`. Where an entry with `text` is below another
one, the common key of the outer one comes first: the fields below
`translations.*` have the texts of the source itself.

```js
const key = textKey(field.textKeys, 'hint'); // '' if there is none
if (key) hint.textContent = t(key);
```

## Values: loading and saving

`site/assets/schema/values.js` turns the content of a file into the values of
its form and back. It works on the resolved schema of any kind.

```js
const values = toForm(schema, loaded); // loaded: the parsed file, or undefined for a new one
const { file, leftOut } = toFile(schema, values, loaded);
const keys = unknown(CORE_SCHEMA.source, loaded); // [{ path: 'area.zom', near: 'zoom' }]
```

| Function | Returns |
|---|---|
| `toForm(schema, obj)` | the values of the keys with an input; a key the file does not have is missing |
| `toFile(schema, values, loaded)` | `file`: the content to save; `leftOut`: the paths of the keys of the loaded file that a condition hides |
| `unknown(node, obj)` | the keys the generated part does not know, also below keys without an input: `path`, and `near`, the known key of the same object that the name resembles, or `''` |
| `applies(when, own, file)` | whether all conditions of a field or section hold; `own` (the object it is in) and `file` are `{ fields, values }` |

`corecheck.js` reports what `unknown` finds, for the form and for the start page.

The checks of a loaded instance report no sentences: a problem is `{ path, code,
values }`. `messages.js` words it, with the label of the field, from the texts in
`texts/en/`, and so do the rules of the forms: one cause reads the same at the
field, in the result bar and on the start page.

None of them changes its arguments. A page that shows and hides fields uses
`applies`, so that it hides what `toFile` leaves out.

### The shape of the values

| In the schema | Value |
|---|---|
| object with fixed keys | an object |
| list of objects | rows: `{ value, from }` |
| map, also with `control: 'custom'` | rows: `{ key, value, from }` |
| anything else | as in the file |

`from` is the index or the name of the element in the loaded file. It stays
with the row when the user moves, renames or edits it, so that the element keeps
its unknown keys; a new row has none. A file that is a map has rows as its
values. With `short`, the plain text is the value of that key.

The form returns a value the user did not change exactly as it got it, not
trimmed or sorted. Without a value, a key is missing, `undefined`, `null`, `''`,
`NaN` or an empty list or object.

### What is written

The first rule that fits decides, for each key at every level:

1. A key the schema does not know stays as loaded.
2. `keep: 'file'`: as loaded, whatever the form says.
3. Another key without an input or without an entry: as loaded, unless `values`
   holds a value for it (`schemaVersion`).
4. A field hidden by its own condition or that of its section is not written. If
   the loaded file has the key, its path is in `leftOut`. Where a condition with
   `keep` hid it in the loaded file too, it stays as loaded.
5. A value the user did not change is written as loaded, also an explicit
   default such as `"staticPages": false`, or a value whose type does not fit.
6. A required key is always written, without a value as `''`, `[]`, `{}`, `false`
   or `null` (number).
7. An optional key is written when it has a value other than its default. A
   checkbox without `default` has the default `false`.

Elements of lists and maps are always written; a row of a map without a name is
not. A changed value of a type with `short` is written as a plain text when
only that key is set. A key in another case (`Name`) is the same key, as in the
core, and gets the spelling of the schema.

### The order of the keys

- A loaded object keeps the order of its keys, unknown ones included, at every
  depth. A key that goes leaves the others in place.
- A new key stands after the nearest key before it in `keyOrder`, or else before
  the nearest one after it. With only unknown keys around it, it comes first.
- A new file or object is in the order of `keyOrder`.

Only the order is kept, not the layout: a changed file is written with two spaces
per level and one value per line, so an object or list that stood on one line is
spread out. A page gives an unchanged file as the text it was loaded from, also in
its download and copy.

### Conditions without a value

A condition whose key has no value looks at the default of that key, or at the
value `given` returns for it: a source with a preset has the type of the preset,
which its file does not name.

## The form of a page

`site/assets/form/` builds the form from the resolved schema: sections, labels,
hints, controls, conditions and the message at each field. A page adds what the
schema cannot say. `kinds/categories/page.js` is the example to copy.

### The files of a page

- `site/pages/<kind>.md` holds the texts and the mounts: `data-cfg-import`,
  `data-cfg-form` for the form and `data-cfg-output`.
- `kinds/<kind>/page.js` exports the page spec:

  ```js
  const spec = schemaPage({ kind: 'categories', rules: categoriesRules });
  export { spec };
  ```

- `kinds/<kind>/rules.js` holds the checks that need more than one field.

A text that belongs to a section is its `.intro`, not a text of the Markdown
page.

### Special cases at a glance

What goes beyond a plain input, and where it is set:

| Name | Set in | For |
|---|---|---|
| `format` | [entry](#an-entry) | the date, time or URL input of the browser |
| `raw` | entry | a text whose spaces at the ends count |
| `commas` | entry, with `lines` | a short list on one line |
| `anyCase` | entry, with `choices` | values the core takes in any case |
| `zeroUnset` | entry, with `min` | a number for which the core reads 0 as "not set" |
| `keep: 'file'` | entry, with `input: false` | a value only the core writes |
| `members` | entry, as `control` | an object of which a file has a few of many keys |
| `filled` | condition in `when` | a field that depends on whether another has a value |
| `keep: true` | condition in `when` | a hidden value that stays, such as the override of a preset |
| `given` | [option of `schemaPage`](#options-of-schemapage) | a value a condition takes for a key the file does not name |
| `fixed` | option of `schemaPage` | the value of a key without an input |
| `ofName` | [problem](#problems) | a message about the name of an entry of a map |
| `group` | problem | a message about several fields of one object |
| `render`, `always` | [column of a list](#lists-and-maps) | the content of a column, and one that every row shows |

### Options of `schemaPage`

| Option | Meaning |
|---|---|
| `kind` | the kind of file |
| `rules(file, extras)` | the problems that need more than one field, see [Problems](#problems) |
| `widgets` | `{ <name>: factory }` for `control: 'custom'`, see [Widgets](#widgets) |
| `lists` | `{ <path>: hooks }`, by the path of the list or map in the schema, see [Lists and maps](#lists-and-maps) |
| `suggestions` | `{ <suggest>: (file) => names }`; without it, the names of the loaded instance |
| `extras` | entries of fields that are no keys of the file, such as its name; their texts are `<kind>.<name>.label` and so on |
| `fixed(loaded)` | values of keys without an input, such as `schemaVersion`; `loaded` is the content of the loaded file, `{}` or `undefined` for a new one |
| `given(values)` | values conditions take for keys the file has none for; they are not written |
| `ready(ctx)` | called once, when the form is in the page and still empty |
| any other | goes into the page spec as it is: `folder`, `file`, `changed`, `imported`, `meta`, `restore`, `cleared` (`pagestate.js`) |

`ctx.version` is the version of the schema, see
[Which version is used](#which-version-is-used). `ctx.form` is the form:

| Member | Meaning |
|---|---|
| `at(key)` | the control of a key of the file, with `get()` and `set(value)`, for a list also `render()` after its rows were changed; `at('')` for a file that is a map |
| `content()` | `{ file, leftOut }`, as from `toFile` |
| `values()` | the values as the fields hold them, also a default that was entered and those of hidden fields |
| `problems()` | what is wrong with the file, with the field of each problem |
| `reveal()` | shows every problem, also those of fields the user has not left |
| `extras()`, `setExtras(values)` | the values of the extra fields |
| `find(path, open)` | the input for a path of the file; `open` opens the entry it is in |
| `section(id)`, `sections` | `{ id, element, body, state }` of one section or all |
| `update()` | evaluates the conditions and problems again |

The `state` of a section is `{ hidden, filled, problems , holds }`. `filled` and
`problems` are on its element as `data-filled` and `data-problems` too.

### Sections

A section is a native `<details>` with its title as a heading in the
`<summary>`, its `intro` and then its fields. The builder opens and closes the
sections when the form is filled and when an entry is opened; after that the
user does, and nothing closes them again. It starts open

- when it is `open` in the schema,
- when a field that is shown in it is `required`, or
- when it has a problem.

A section that a condition brings is opened by the same rules. *Open all* and
*Close all* stand above the sections. `find(path, true)` and the link of a
problem open the sections around the field.

The summary of a closed section says what it holds (`form/summary.js`) and
shows its number of problems with a sign. It says the number of values with the
first one, or `12 entries` for a section with only a list. Without a value of
its own it says "Empty · …" with the text `<kind>.section.<id>.empty`, what the
section is for; without that text "Defaults" if a field has a default, else
"Empty".

### Fields

The `name` of an input is the path of its field in the schema, such as
`categories.*.name`. One entry of a list is edited at a time, so each path is in
the page once. The builder writes these parts itself; they do not go into the
texts:

- "(required)" after the label
- "Example: …" from the text part `example`
- "Default: …" from `default`
- the note about the `OL_` variable from `env`

More text parts than `label`, `hint` and `example`:

| Part | For |
|---|---|
| `choice.<value>` | the label of a value in `choices`; without it, the value itself |
| `error.<check>` | another message for a check: `required`, `unique`, `number`, `integer`, `integers`, `range`, `min`, `max`, `maxLength`, `pattern`, `choice`, `text`, `boolean`, `list`, `object` |
| `add`, `empty` | the button and the empty table of a list or map |
| `unset` | the empty choice of a `select`; without it, "Default (…)" or "Not set" |

### Problems

The builder checks what the schema says: required values, the type of a value,
unique, limits, `pattern` and `choices`. A field a condition hides is not
checked. Keys the schema does not know are reported by `corecheck.js`, at their
entry if they are in one and else in the result bar. A rule gets the content of
the file and returns the rest; it repeats none of these:

```js
{ path: 'categories[2].group', text: 'Choose another category as “Group”, or leave it empty.', blocks: true }
```

`path` is the place in the file, with an index for a list and the name for a
map: `sets.berlin.zoom`. The message is shown at that field, in the row of its
entry and in the list of problems, which leads to the field. With `blocks: true`
an entry cannot be saved to its list; the checks of the schema always block.
With `ofName: true` the message is about the name of an entry of a map and is
shown at that input.

A rule about several fields of one object names the field that needs the change
and sets `group: true`:

```js
{ path: 'area.radiusKm', text: 'Enter “Radius in km”, or clear latitude and longitude.', group: true }
```

The message then stands once at the group of the object, below its hint. Every
input of the group points to it, and only the field of `path` is marked invalid.

A message uses the words of the label and says what to do, in at most two
sentences: no “invalid” and no bare “required”.

An untouched form shows no messages. A field shows its message once the user has
left it, or after *Download* or the problem counter of the result bar; a loaded
file and an opened entry show theirs at once. Once shown, a message is checked
again while typing. A group counts as left when the focus leaves the group.

### Hints

A hint is at most one sentence, only where it prevents an error. The default,
the `OL_` variable and the example are written after it by the builder. Forms
have no placeholders.

### Lists and maps

| Hook | Meaning |
|---|---|
| `columns` | `[{ label, render(row), always }]`; without it, the first four short fields |
| `renamed(from, to, form)` | the name of an entry was changed; returns a note for the user |
| `removeNote(row, form)` | what the message after a removal adds |
| `opened(row, form)`, `closed(form)` | an entry is opened in its row, or closed |

An entry is named by its `unique` field, or by its first text.

Every entry is one row with its name, the pictures of columns that have no text
(such as an icon) and the first other column with a value. A column with
`always: true` is shown in every row besides these, as a quiet addition at its
end, which wraps to a second line on a narrow screen. It is never the value of
the row, and its `render` returns the whole text, without the `label`, also
when there is nothing to say ("not used"). `usageColumn(refsOf, keyOf)` of
`instancerefs.js` makes such a column for a loaded instance. A row opens its
entry in place, one at a time; the move buttons and *Remove “name”* stand in the
open entry. A removal can be undone. Opening another row saves what was
changed in the open one, or leaves it open with the problems. A new entry is
begun with the button below the rows. From 20 entries a *Find* field shows the
hits. An entry with `item.sections` has sections by the rules above.

### Widgets

A widget is the input for a value the controls do not fit. Keys of one object
that name the same widget share it. Its value is always an object with its keys.

```js
function hoursWidget(fields, { changed, values, make }) {
	return { element, get: () => ({ hours }), set({ hours }) {}, show(items) {}, find: (rest) => input, refresh(file) {} };
}
```

`fields` holds the descriptions of its keys. Call `changed()` after a change that
fires no `input` event. `values()` returns the object the keys are in, and
`make(field)` builds the control of another description. `show`, `find`, `refresh`
and `broken` (the inputs that stand for no value, as `{ rest: '<key>', text }`) are optional.
`get` returns the value of `set` as it is until the user
changes it, so that a file is not rewritten by being shown. The builder shows
the label, the hint and the messages. Every input of a widget needs its own label.

## Kinds without a file of the core

Three pages have a form whose values go into no file the core reads as JSON:

| Kind | Page | Its values go into |
|---|---|---|
| `compose` | Docker Compose | `composegen.js`: `compose.yaml`, `env.example`, `docker run` |
| `legal` | Imprint and privacy | `legal/templates.js`: two pages of the instance |
| `theme` | Colours and logo | `theme.js`: `site/css/theme.css` |

Entries, sections, texts and the form are as described above. What differs:

- **No generated part.** `schema/fields/<kind>.js` exports `{ node, additions }`;
  `node` holds the types in the notation of the generated part and is written by
  hand.
- **A list of their own.** They are in `PAGE_KINDS`, not in `ADDITIONS`, so there is
  one schema for them whatever version the loaded instance has.
  `pageSchema(kind)` resolves it. The completeness test covers both lists.
- **No `schemaPage`.** The page builds its form with `createForm(schema, options)`,
  keeps its own draft and shows the result itself. It reads the form with
  `values()`: `content()` leaves out what equals the default.
- **Problems.** What the schema cannot say is a cause with a code, worded by
  `messageOf` with the text `problem.<code>` from the texts of the kind.
- **Drafts.** `fromDraft` of `form/plaindraft.js` turns a draft into values. It also
  reads the drafts from before these forms had a schema, so the name of a field
  stays when its label changes.

`theme.js` and `themetokens.js` stay the source of the colour roles, their defaults
and their contrast pairs. The fields of `theme` are made from `ROLES`; a new role
needs its `label` in `texts/en/theme.js`.

### The `OL_` variables of Docker Compose

`schema/variables.js` lists which variables the page offers and takes the name, the
default, the limits and the choices of each from the entry with `env` in
`fields/instance.js`. A variable without a key in `instance.json` is in
`ONLY_VARIABLES`, with the reason.

`instance.json` has durations as a whole number, with the unit in the name of the
key (`fetchIntervalMinutes`, `shutdownDelaySeconds`); a variable takes a Go
duration. Limits are compared in seconds, and a default is written in the largest
unit that needs no fraction: 360 minutes is `6h`.

A key with a new `env` fails the unit tests until it is in `OFFERED` or, with a
reason, under `notOffered` in `tests/compose/variables.json`. With a core checkout,
that file is held to the core.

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

### Which version is used

`schemaId` in `migrations.js` maps the format of an instance to the `id`: the
last step that is not newer, else `none`. `instanceschema.js` applies it to the
loaded files, so the version follows from `instance.json`:

| Loaded | Schema |
|---|---|
| an older format, kept | that of the format |
| an older format, updated | the current one |
| a newer format, an invalid `schemaVersion`, no `instance.json`, no instance | the current one |

`WS.schema()` (`workspace.js`) returns `{ id, label }`, `WS.schemaCore()` the
generated part for the field check. `schemaPage` builds the form from that
version and passes it on as `ctx.version`, the result of `load`. A page needs
to do nothing for it, except where its own code names a key that an older format
does not have: check `ctx.version.schema(kind).root.fields` for it.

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

`tests/schema/` checks, for every kind, that each key has an entry
with an input or a reason, that no entry lacks its key in the core, that
controls fit the types, that labels, sections and widgets exist and that every
text of a section belongs to one. With a core checkout,
`scripts/test.sh` also compares the generated part with a fresh one.

`schema/fields/instance.js` holds the limits, defaults, choices
and `OL_` variables of `instance.json`: the form and `corecheck.js` read them
there. With a core checkout, `scripts/test.sh` hands them to the core's code
(`tests/instance/`), so a limit that differs from the core fails the run. The
limits, defaults and choices of `schema/fields/source.js` are held to it the same
way (`tests/sourcetest/limits_test.go`).

`tests/form/` checks the form builder: each control, the checks, sections,
conditions and when a message is shown.

`tests/schema/values.js` checks each rule of loading and saving. With a core
checkout, every config file of the core's `example-instance/` must also come out
unchanged: with an input for every key and with the schema of its kind.

With a docs checkout as second argument, `scripts/test.sh` also checks the
field reference of docs.openlitfass.org against the schema (`tests/docs/`, see
[the README](../README.md#the-field-reference-of-the-docs)).
