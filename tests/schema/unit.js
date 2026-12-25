/* The schema of the instance files (docs/schema.md): joining its two parts,
   the texts, the completeness of the kinds whose page uses it, and the
   generated part against the core's structs. */
import { CORE_SCHEMA } from '../../site/assets/schema/core/0.16.0.js';
import { categories } from '../../site/assets/schema/fields/categories.js';
import { holidays } from '../../site/assets/schema/fields/holidays.js';
import { inbox } from '../../site/assets/schema/fields/inbox.js';
import { instance } from '../../site/assets/schema/fields/instance.js';
import { places } from '../../site/assets/schema/fields/places.js';
import { source } from '../../site/assets/schema/fields/source.js';
import { PAGE_KINDS, pageSchema } from '../../site/assets/schema/pagekinds.js';
import { resolve } from '../../site/assets/schema/resolve.js';
import { createTranslator, textKey, texts } from '../../site/assets/texts/t.js';
import { canonical, eq, ok, test } from '../sourcetest/harness.js';
import { completenessProblems } from './completeness.js';
import * as F from './fixture.js';
import { widgetsOf } from './widgets.js';

const ADDITIONS = { categories, holidays, inbox, instance, places, source };

const fixture = resolve('fixture', F.node, F.additions);

/* the problems of the fixture with some of its entries replaced */
const problemsWith = (fields, more) =>
	completenessProblems(
		resolve('fixture', F.node, { ...F.additions, ...more, fields: { ...F.additions.fields, ...fields } }),
		F.texts,
		F.widgets,
	);

/* ---------- resolve.js ---------- */

test('schema: a description holds the type and the properties of the entry', () => {
	eq(fixture.root.fields.pages, {
		path: 'pages',
		type: 'i',
		textKeys: ['fixture.pages'],
		section: 'more',
		control: 'number',
		min: 1,
		default: 10,
		when: [{ key: 'type', in: ['json'] }],
	});
});

test('schema: paths go through lists and maps with a *', () => {
	const { steps, extract, labels } = fixture.root.fields;
	eq([steps.item.path, steps.item.fields.url.path], ['steps.*', 'steps.*.url']);
	eq(extract.value.fields.all.path, 'extract.*.all');
	eq([labels.key.path, labels.value.path], ['labels.key', 'labels.*']);
});

test('schema: the display order is that of the entries, the key order names its keys first', () => {
	const { root } = fixture;
	eq(Object.keys(root.fields), Object.keys(F.additions.fields));
	eq(root.keyOrder.slice(0, 4), ['name', 'type', 'pages', 'open']);
	eq(root.fields.steps.item.keyOrder, ['note', 'url']);
	eq(root.fields.area.keyOrder, ['lat', 'lng']);
});

test('schema: a shared text key also counts for the entries below', () => {
	const { title } = fixture.root.fields;
	eq(title.textKeys, ['fixture.title', 'fixture.rule']);
	eq(title.fields.path.textKeys, ['fixture.title.path', 'fixture.rule.path']);
});

test('schema: a key without an input has no descriptions below it', () => {
	const { status } = fixture.root.fields;
	eq([status.input, status.keep, status.fields], [false, 'file', undefined]);
});

test('schema: a key without an entry comes last and has no control', () => {
	const schema = resolve('small', { o: { a: 's', b: 's' } }, { fields: { b: { control: 'text' } } });
	eq(Object.keys(schema.root.fields), ['b', 'a']);
	eq(schema.root.fields.a, { path: 'a', type: 's', textKeys: ['small.a'], when: [] });
});

test('schema: entries for keys the core does not have are left out and listed', () => {
	const schema = resolve(
		'small',
		{ o: { a: 's' } },
		{
			keyOrder: ['later', 'a'],
			fields: { a: { control: 'text', item: { fields: { x: { control: 'text' } } } }, new: { control: 'text' } },
		},
	);
	eq(Object.keys(schema.root.fields), ['a']);
	eq(schema.root.keyOrder, ['a']);
	eq(schema.ignored.sort(), ['a.*.x', 'later', 'new']);
});

test('schema: a file that is a map is described by its root', () => {
	const { root } = resolve('lists', { m: { l: 's' } }, { root: { control: 'map', value: { control: 'lines' } } });
	eq([root.path, root.control, root.fields], ['', 'map', undefined]);
	eq([root.value.path, root.value.textKeys], ['*', ['lists.*']]);
});

test('schema: sections are closed and without a condition unless they say so', () => {
	const { sections } = resolve('small', { o: {} }, { sections: [{ id: 'main' }] });
	eq(sections, [{ id: 'main', open: false, when: [], textKeys: ['small.section.main'] }]);
});

test('schema: a section goes with its keys in a format that has none of them', () => {
	const entry = (section) => ({ section, control: /** @type {const} */ ('text') });
	const { sections } = resolve(
		'small',
		{ o: { a: 's' } },
		{
			sections: [{ id: 'main' }, { id: 'new' }, { id: 'text' }],
			fields: { a: entry('main'), b: entry('main'), c: entry('new') },
		},
	);
	eq(
		sections.map(({ id }) => id),
		['main', 'text'],
	);
});

test('schema: the elements of a list are described like an object, with sections of their own', () => {
	const { item } = fixture.root.fields.steps;
	eq([item.control, item.fields.note.section], ['object', 'notes']);
	eq(item.sections, [
		{ id: 'request', open: true, when: [], textKeys: ['fixture.steps.*.section.request'] },
		{ id: 'notes', open: false, when: [{ key: 'url', in: ['x'] }], textKeys: ['fixture.steps.*.section.notes'] },
	]);
});

/* ---------- t.js ---------- */

test('texts: placeholders and plurals; a missing text shows its key', () => {
	const t = createTranslator('en-GB', { 'a.one': '{count} day', 'a.other': '{count} days', b: 'Up to {max}, {gone}' });
	eq([t('a', { count: 1 }), t('a', { count: 3 })], ['1 day', '3 days']);
	eq(t('b', { max: 9 }), 'Up to 9, {gone}');
	eq(t('c.d'), 'c.d');
});

test('texts: the own text of a field comes before the shared one', () => {
	const table = { 'x.title.label': 'Title', 'x.rule.label': 'Rule', 'x.rule.hint': 'A rule' };
	const keys = ['x.title', 'x.rule'];
	eq(textKey(keys, 'label', table), 'x.title.label');
	eq(textKey(keys, 'hint', table), 'x.rule.hint');
	eq(textKey(keys, 'example', table), '');
});

/* ---------- completeness ---------- */

test('completeness: a complete schema has no problems', () => {
	eq(completenessProblems(fixture, F.texts, F.widgets), []);
});

const { name, area, steps, labels, extract, params } = F.additions.fields;
const { url, note } = steps.item.fields;
const withItem = (item) => ({ steps: { ...steps, item: { ...steps.item, ...item } } });
/* name, the replaced entries, the problem */
const MISTAKES = [
	['a missing entry', { name: undefined }, 'name: no entry'],
	['a missing entry in a list', withItem({ fields: { url } }), 'steps.*.note: no entry'],
	[
		'an unknown section in a list',
		withItem({ fields: { url: { ...url, section: 'main' }, note } }),
		'steps.*.url: unknown section “main”',
	],
	[
		'a field of an entry outside the sections of the entry',
		withItem({ fields: { url, note: { ...note, section: undefined } } }),
		'steps.*.note: unknown section “undefined”',
	],
	[
		'a section below an entry that is in one',
		{ area: { ...area, fields: { ...area.fields, lat: { ...area.fields.lat, section: 'main' } } } },
		'area.lat: unknown section “main”',
	],
	[
		'a section of a list without a title',
		withItem({ sections: [...steps.item.sections, { id: 'extra' }] }),
		'steps.* section extra: no title',
	],
	['no reason', { status: { input: false } }, 'status: no input and no reason (“why”)'],
	['a key the core lacks', { nme: name }, 'nme: the core has no such key'],
	['a wrong control', { name: { ...name, control: 'number' } }, 'name: the control “number” does not fit the type "s"'],
	['an unknown control', { name: { ...name, control: 'slider' } }, 'name: unknown control “slider”'],
	['no choices', { name: { ...name, control: 'select' } }, 'name: no choices'],
	['an unknown section', { name: { ...name, section: 'gone' } }, 'name: unknown section “gone”'],
	['an unknown widget', { params: { ...params, widget: 'gone' } }, 'params: unknown widget “gone”'],
	['a map without value', { labels: { ...labels, value: undefined } }, 'labels: a map without “value”'],
	['unknown suggestions', { name: { ...name, suggest: 'towns' } }, 'name: unknown suggestions “towns”'],
	[
		'a condition on an unknown key',
		{ name: { ...name, when: { key: 'typ', in: ['json'] } } },
		'name: a condition without a known key or values: “typ”',
	],
	[
		'an unknown short form',
		{ extract: { ...extract, value: { ...extract.value, short: 'css' } } },
		'extract.*: “short” names no key: “css”',
	],
	[
		'a widget that leaves out a key',
		{ area: { ...area, control: 'custom', widget: 'params', fields: { lat: area.fields.lat } } },
		'area.lng: no entry',
	],
];
MISTAKES.forEach(([what, fields, problem]) => {
	test(`completeness: finds ${what}`, () => {
		eq(problemsWith(fields), [problem]);
	});
});

test('completeness: finds missing labels and section titles', () => {
	const { 'fixture.name.label': _label, 'fixture.section.main.title': _title, ...rest } = F.texts;
	eq(completenessProblems(fixture, rest, F.widgets), ['section main: no title', 'name: no label']);
});

test('completeness: finds the text of a section that does not exist', () => {
	const table = { ...F.texts, 'fixture.section.gone.empty': 'Nothing', 'fixture.section.more.emtpy': 'Typo' };
	eq(completenessProblems(fixture, table, F.widgets), [
		'text without a section: fixture.section.gone.empty',
		'text without a section: fixture.section.more.emtpy',
	]);
});

test('completeness: every kind of file has additions', () => {
	eq(Object.keys(ADDITIONS).sort(), Object.keys(CORE_SCHEMA).sort());
});

Object.entries(ADDITIONS).forEach(([kind, additions]) => {
	test(`completeness: ${kind}`, () => {
		eq(completenessProblems(resolve(kind, CORE_SCHEMA[kind], additions), texts, widgetsOf(kind)), []);
	});
});

test('completeness: a page without a file of the core has no name of a kind of file', () => {
	eq(
		Object.keys(PAGE_KINDS).filter((kind) => Object.hasOwn(CORE_SCHEMA, kind)),
		[],
	);
});

Object.keys(PAGE_KINDS).forEach((kind) => {
	test(`completeness: ${kind}, a page without a file of the core`, () => {
		eq(completenessProblems(pageSchema(kind), texts, widgetsOf(kind)), []);
	});
});

/* ---------- parity, with the data scripts/test.sh takes from the core ---------- */

if (window.CORE_SCHEMA) {
	test('schema: the generated part has the keys and types of the core', () => {
		ok(
			canonical(CORE_SCHEMA) === canonical(window.CORE_SCHEMA),
			'site/assets/schema/core/ differs from the core’s structs: run scripts/schema.sh <openlitfass checkout> and check that corecheck.js still fits',
		);
	});
}
