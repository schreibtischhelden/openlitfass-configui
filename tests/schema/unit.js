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
import { resolve } from '../../site/assets/schema/resolve.js';
import { createTranslator, textKey, texts } from '../../site/assets/texts/t.js';
import { canonical, eq, ok, test } from '../sourcetest/harness.js';
import { completenessProblems } from './completeness.js';
import * as F from './fixture.js';

const ADDITIONS = { categories, holidays, inbox, instance, places, source };
/* the names of the widgets the pages register; none yet */
const WIDGETS = new Set();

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
	eq(steps.item.url.path, 'steps.*.url');
	eq(extract.value.fields.all.path, 'extract.*.all');
	eq([labels.key.path, labels.value.path], ['labels.key', 'labels.*']);
});

test('schema: the display order is that of the entries, the key order names its keys first', () => {
	const { root } = fixture;
	eq(Object.keys(root.fields), Object.keys(F.additions.fields));
	eq(root.keyOrder.slice(0, 4), ['name', 'type', 'pages', 'open']);
	eq(root.fields.steps.keyOrder, ['note', 'url']);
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
	const schema = resolve('small', { o: { a: 's', b: 's' } }, { migrated: false, fields: { b: { control: 'text' } } });
	eq(Object.keys(schema.root.fields), ['b', 'a']);
	eq(schema.root.fields.a, { path: 'a', type: 's', textKeys: ['small.a'], when: [] });
});

test('schema: entries for keys the core does not have are left out and listed', () => {
	const schema = resolve(
		'small',
		{ o: { a: 's' } },
		{
			migrated: false,
			keyOrder: ['later', 'a'],
			fields: { a: { control: 'text', item: { x: { control: 'text' } } }, new: { control: 'text' } },
		},
	);
	eq(Object.keys(schema.root.fields), ['a']);
	eq(schema.root.keyOrder, ['a']);
	eq(schema.ignored.sort(), ['a.*.x', 'later', 'new']);
});

test('schema: a file that is a map is described by its root', () => {
	const { root } = resolve(
		'lists',
		{ m: { l: 's' } },
		{ migrated: true, root: { control: 'map', value: { control: 'lines' } } },
	);
	eq([root.path, root.control, root.fields], ['', 'map', undefined]);
	eq([root.value.path, root.value.textKeys], ['*', ['lists.*']]);
});

test('schema: sections are closed and without a condition unless they say so', () => {
	const { sections } = resolve('small', { o: {} }, { migrated: true, sections: [{ id: 'main' }] });
	eq(sections, [{ id: 'main', open: false, when: [], textKeys: ['small.section.main'] }]);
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
/* name, the replaced entries, the problem */
const MISTAKES = [
	['a missing entry', { name: undefined }, 'name: no entry'],
	['a missing entry in a list', { steps: { ...steps, item: { url: steps.item.url } } }, 'steps.*.note: no entry'],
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

test('completeness: every kind of file has additions', () => {
	eq(Object.keys(ADDITIONS).sort(), Object.keys(CORE_SCHEMA).sort());
});

Object.entries(ADDITIONS)
	.filter(([, additions]) => additions.migrated)
	.forEach(([kind, additions]) => {
		test(`completeness: ${kind}`, () => {
			eq(completenessProblems(resolve(kind, CORE_SCHEMA[kind], additions), texts, WIDGETS), []);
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
