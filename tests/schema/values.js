/* Loading and saving by the schema (site/assets/schema/values.js): each
   rule on kinds that only the tests know, then the files of the core's
   example instance, which scripts/test.sh puts into out/examples.js. */
import { resolve } from '../../site/assets/schema/resolve.js';
import { applies, toFile, toForm, unknown } from '../../site/assets/schema/values.js';
import { ADDITIONS, CURRENT_SCHEMA } from '../../site/assets/schema/versions.js';
import { eq, ok, test } from '../sourcetest/harness.js';
import * as F from './fixture.js';

const fixture = resolve('fixture', F.node, F.additions);

/* a kind with the given keys: { name: [type, entry] } */
const kindOf = (keys, more) =>
	resolve(
		'small',
		{ o: Object.fromEntries(Object.entries(keys).map(([name, [type]]) => [name, type])) },
		{
			fields: Object.fromEntries(Object.entries(keys).map(([name, [, entry]]) => [name, entry])),
			...more,
		},
	);

/* a file that is a map of objects */
const byName = resolve(
	'by-name',
	{ m: { o: { icon: 's', area: { o: { lat: 'f' } } } } },
	{
		root: {
			control: 'map',
			value: {
				control: 'object',
				fields: { icon: { control: 'text' }, area: { control: 'object', fields: { lat: { control: 'number' } } } },
			},
		},
	},
);

/* what is saved after the user made a change to the loaded file */
function edit(schema, loaded, change) {
	const values = toForm(schema, loaded);
	change(values);
	return toFile(schema, values, loaded).file;
}

/* eq does not see the order of keys */
const eqText = (actual, expected) => ok(JSON.stringify(actual) === JSON.stringify(expected), JSON.stringify(actual));

const REQUIRED = { type: 'json', name: 'x' };
/** @type {(values: any) => void} */
const nothing = () => {};

/* ---------- toForm ---------- */

test('values: the form gets the keys with an input, lists and maps as rows', () => {
	const obj = {
		...REQUIRED,
		tags: ['a'],
		area: { lat: 1, colour: 'red' },
		steps: [{ url: 'u' }],
		labels: { de: 'Hallo' },
		extract: { title: 'h1', link: { selector: 'a', all: true } },
		status: { lastError: 'e' },
		extra: 1,
	};
	eq(toForm(fixture, obj), {
		...REQUIRED,
		tags: ['a'],
		area: { lat: 1 },
		steps: [{ value: { url: 'u' }, from: 0 }],
		labels: [{ key: 'de', value: 'Hallo', from: 'de' }],
		extract: [
			{ key: 'title', value: { selector: 'h1' }, from: 'title' },
			{ key: 'link', value: { selector: 'a', all: true }, from: 'link' },
		],
	});
});

test('values: without a file the form gets no values', () => {
	eq([toForm(fixture), toForm(byName)], [{}, []]);
});

test('values: a change of the form values does not change the loaded file', () => {
	const loaded = { ...REQUIRED, tags: ['a'] };
	const file = edit(fixture, loaded, (values) => values.tags.push('b'));
	eq([file.tags, loaded.tags], [['a', 'b'], ['a']]);
});

/* ---------- toFile: required, optional, default ---------- */

test('values: a required key is always written, an optional one only with a value', () => {
	const schema = kindOf({
		text: ['s', { control: 'text', required: true }],
		list: [{ l: 's' }, { control: 'lines', required: true }],
		area: [{ o: { lat: 'f' } }, { control: 'object', required: true, fields: { lat: { control: 'number' } } }],
		map: [{ m: 's' }, { control: 'map', required: true, value: { control: 'text' } }],
		on: ['b', { control: 'checkbox', required: true }],
		note: ['s', { control: 'text' }],
		tags: [{ l: 's' }, { control: 'lines' }],
		where: [{ o: { lat: 'f' } }, { control: 'object', fields: { lat: { control: 'number' } } }],
	});
	eq(toFile(schema, {}).file, { text: '', list: [], area: {}, map: {}, on: false });
	eq(toFile(schema, { note: '', tags: [], where: { lat: undefined } }).file, toFile(schema, {}).file);
});

test('values: a new file leaves defaults out', () => {
	const schema = kindOf({
		pages: ['i', { control: 'number', default: 10 }],
		open: ['b', { control: 'checkbox' }],
		robots: ['b', { control: 'checkbox', default: true }],
	});
	eq(toFile(schema, { pages: 10, open: false, robots: true }).file, {});
	eq(toFile(schema, { pages: 0, open: true, robots: false }).file, { pages: 0, open: true, robots: false });
});

test('values: an explicit default stays when the user did not change it', () => {
	const loaded = { ...REQUIRED, pages: 10, open: false, tags: [], area: {}, labels: {}, steps: [] };
	eq(edit(fixture, loaded, nothing), loaded);
	eq(
		edit(fixture, loaded, (values) => {
			values.name = 'y';
		}),
		{ ...loaded, name: 'y' },
	);
});

test('values: a key the user empties or sets to its default goes', () => {
	const loaded = { ...REQUIRED, pages: 5, open: true, area: { lat: 1 }, steps: [{ url: 'u' }], labels: { a: 'b' } };
	const file = edit(fixture, loaded, (values) => {
		Object.assign(values, { pages: 10, open: false, area: { lat: undefined }, steps: [], labels: [] });
	});
	eq(file, REQUIRED);
});

test('values: a value of a type the form cannot show stays until the user sets one', () => {
	const loaded = { ...REQUIRED, area: 'here', steps: [null, 'x'], labels: null, extract: { a: 3 } };
	eq(edit(fixture, loaded, nothing), loaded);
	eq(edit(fixture, loaded, (values) => (values.area = { lat: 1 })).area, { lat: 1 });
});

/* ---------- toFile: conditions ---------- */

test('values: a field hidden by its condition is not written and reported when the file had it', () => {
	const loaded = { type: 'html', name: 'x', pages: 5, open: false };
	eq(toFile(fixture, toForm(fixture, loaded), loaded), {
		file: { type: 'html', name: 'x' },
		// open has no condition of its own, but its section has
		leftOut: ['pages', 'open'],
	});
	eq(toFile(fixture, { type: 'html', name: 'x', pages: 5 }).leftOut, []);
});

test('values: a condition in a list looks at the same element', () => {
	const loaded = {
		...REQUIRED,
		steps: [
			{ url: 'x', note: 'a' },
			{ url: 'y', note: 'b' },
		],
	};
	eq(toFile(fixture, toForm(fixture, loaded), loaded), {
		file: { ...REQUIRED, steps: [{ url: 'x', note: 'a' }, { url: 'y' }] },
		leftOut: ['steps[1].note'],
	});
});

test('values: a condition below the top level can look at the file, and counts a default', () => {
	const text = { control: 'text', when: { key: 'type', in: ['json'] } };
	const schema = kindOf({
		type: ['s', { control: 'select', choices: ['json', 'html'], default: 'json' }],
		rules: [{ m: { o: { path: 's' } } }, { control: 'map', value: { control: 'object', fields: { path: text } } }],
	});
	const loaded = { rules: { title: { path: 'a' } } };
	eq(toFile(schema, toForm(schema, loaded), loaded), { file: loaded, leftOut: [] });
	const html = { type: 'html', ...loaded };
	eq(toFile(schema, toForm(schema, html), html), {
		file: { type: 'html', rules: { title: {} } },
		leftOut: ['rules.title.path'],
	});
});

test('values: all conditions must hold; the own object comes before the file', () => {
	const field = (/** @type {object} */ more) => kindOf({ a: ['s', { control: 'text', ...more }] }).root.fields;
	const file = { fields: field({}), values: { a: '1' } };
	const own = { fields: field({ default: '2' }), values: {} };
	const when = (...values) => values.map((value) => ({ key: 'a', in: [value] }));
	eq([applies([], own, file), applies(when('2'), own, file), applies(when('1'), own, file)], [true, true, false]);
	eq(applies(when('1', '2'), own, file), false);
	eq(applies(when('1'), { fields: {}, values: {} }, file), true);
	eq(applies([{ key: 'gone', in: ['1'] }], own, file), false);
});

test('values: a condition can ask for any value', () => {
	const schema = kindOf({
		days: [{ l: 's' }, { control: 'lines' }],
		from: ['s', { control: 'text', when: { key: 'days', filled: true } }],
	});
	const saved = (loaded) => toFile(schema, toForm(schema, loaded), loaded);
	eq(saved({ days: ['mo'], from: 'x' }), { file: { days: ['mo'], from: 'x' }, leftOut: [] });
	eq(saved({ days: [], from: 'x' }), { file: { days: [] }, leftOut: ['from'] });
	eq(saved({ from: 'x' }), { file: {}, leftOut: ['from'] });
});

test('values: a field stays as loaded when the condition with “keep” hid it there as well', () => {
	const schema = kindOf({
		preset: ['s', { control: 'text' }],
		path: ['s', { control: 'text', when: { key: 'preset', filled: false, keep: true } }],
	});
	const saved = (loaded, change = nothing) => {
		const values = toForm(schema, loaded);
		change(values);
		return toFile(schema, values, loaded);
	};
	const withPreset = { preset: 'a', path: 'x' };
	eq(saved(withPreset), { file: withPreset, leftOut: [] });
	eq(
		saved(withPreset, (values) => {
			values.preset = 'b';
			values.path = 'typed';
		}),
		{ file: { preset: 'b', path: 'x' }, leftOut: [] },
	);
	eq(
		saved({ path: 'x' }, (values) => {
			values.preset = 'a';
		}),
		{ file: { preset: 'a' }, leftOut: ['path'] },
	);
	eq(
		saved(withPreset, (values) => {
			values.preset = undefined;
		}),
		{ file: { path: 'x' }, leftOut: [] },
	);
});

/* ---------- toFile: keys without an input, unknown keys ---------- */

test('values: a key with keep: "file" is always that of the file', () => {
	const loaded = { ...REQUIRED, status: { lastError: 'e', more: 1 } };
	eq(
		edit(fixture, loaded, (values) => (values.status = { lastError: 'z' })),
		loaded,
	);
	eq(toFile(fixture, { ...REQUIRED, status: { lastError: 'z' } }).file, REQUIRED);
});

test('values: another key without an input stays, unless the page gives it a value', () => {
	const schema = kindOf({ version: ['s', { input: false, why: 'set by the config UI' }], plain: ['s', undefined] });
	const loaded = { version: '1', plain: 'p' };
	eq(toForm(schema, loaded), {});
	eq(toFile(schema, {}, loaded).file, loaded);
	eq(toFile(schema, { version: '2' }, loaded).file, { version: '2', plain: 'p' });
});

test('values: unknown keys stay at every depth', () => {
	const loaded = {
		...REQUIRED,
		new: { a: [1] },
		area: { lat: 1, zoom: 3 },
		steps: [{ url: 'u', wait: 1 }],
		extract: { link: { selector: 'a', css: true } },
	};
	const file = edit(fixture, loaded, (values) => {
		values.area.lat = 2;
		values.steps[0].value.url = 'v';
		values.extract[0].value.selector = 'b';
	});
	eq(file, {
		...REQUIRED,
		new: { a: [1] },
		area: { lat: 2, zoom: 3 },
		steps: [{ url: 'v', wait: 1 }],
		extract: { link: { selector: 'b', css: true } },
	});
	// also when the user empties the known ones
	eq(edit(fixture, loaded, (values) => delete values.area).area, { zoom: 3 });
});

test('values: a name like __proto__ is a key like any other', () => {
	const loaded = JSON.parse('{"type":"json","name":"x","labels":{"__proto__":"a"},"__proto__":{"b":1}}');
	eqText(edit(fixture, loaded, nothing), loaded);
});

test('values: a key in another case is the same key, as in the core', () => {
	const loaded = { ...REQUIRED, Tags: ['a'], AREA: { Lat: 1 } };
	eq(toForm(fixture, loaded).area, { lat: 1 });
	eq(edit(fixture, loaded, nothing), { ...REQUIRED, tags: ['a'], area: { lat: 1 } });
	eq(unknown(fixture.root.type, loaded), []);
});

/* ---------- toFile: lists and maps ---------- */

test('values: moved, removed and new elements of a list keep what belongs to them', () => {
	const loaded = {
		...REQUIRED,
		steps: [
			{ url: 'a', n: 1 },
			{ url: 'b', n: 2 },
			{ url: 'c', n: 3 },
		],
	};
	const file = edit(fixture, loaded, (values) => {
		const [first, , third] = values.steps;
		values.steps = [third, { value: { url: 'new' } }, first];
	});
	eq(file.steps, [{ url: 'c', n: 3 }, { url: 'new' }, { url: 'a', n: 1 }]);
});

test('values: a renamed entry of a map keeps its unknown keys and its place', () => {
	const loaded = { ...REQUIRED, extract: { a: { selector: 'x', n: 1 }, b: 'y' } };
	const file = edit(fixture, loaded, (values) => {
		values.extract[0].key = 'c';
		values.extract.push({ key: '', value: { selector: 'unfinished' } }, { key: 'd', value: {} });
	});
	eqText(file.extract, { c: { selector: 'x', n: 1 }, b: 'y', d: {} });
});

test('values: an entry of a map of texts is written without a value too', () => {
	eq(toFile(fixture, { ...REQUIRED, labels: [{ key: 'a' }] }).file.labels, { a: '' });
});

test('values: a file that is a map keeps its unknown keys and drops what the user removes', () => {
	const loaded = { a: { icon: 'x', n: 1, area: { lat: 1, zoom: 2 } }, b: { icon: 'y' } };
	eq(edit(byName, loaded, nothing), loaded);
	const file = edit(byName, loaded, (rows) => {
		rows[0].value.area.lat = 3;
		rows.pop();
		rows.push({ key: 'c', value: { icon: 'z' } });
	});
	eq(file, { a: { icon: 'x', n: 1, area: { lat: 3, zoom: 2 } }, c: { icon: 'z' } });
	eq(toFile(byName, []).file, {});
	eq(
		unknown(byName.root.type, loaded).map(({ path }) => path),
		['a.n', 'a.area.zoom'],
	);
});

/* ---------- toFile: short form, order ---------- */

test('values: a type with a short form is a text when only that key is set', () => {
	const row = (value) => [{ key: 'a', value }];
	const saved = (value) => toFile(fixture, { ...REQUIRED, extract: row(value) }).file.extract.a;
	eq([saved({ selector: 'h1' }), saved({ selector: 'h1', all: false })], ['h1', 'h1']);
	eq([saved({ selector: 'h1', all: true }), saved({ all: true })], [{ selector: 'h1', all: true }, { all: true }]);
});

test('values: a loaded text gets its long form when needed, a loaded long form stays until it is changed', () => {
	const loaded = { ...REQUIRED, extract: { a: 'h1', b: { selector: 'h2' }, c: { selector: 'h3' } } };
	eq(edit(fixture, loaded, nothing), loaded);
	const file = edit(fixture, loaded, (values) => {
		values.extract[0].value.all = true;
		values.extract[2].value.selector = 'h4';
	});
	eq(file.extract, { a: { selector: 'h1', all: true }, b: { selector: 'h2' }, c: 'h4' });
});

test('values: a new file has the keys in the key order', () => {
	const values = { tags: ['a'], type: 'json', steps: [{ value: { url: 'x', note: 'n' } }], name: 'x' };
	eqText(toFile(fixture, values).file, { name: 'x', type: 'json', tags: ['a'], steps: [{ note: 'n', url: 'x' }] });
});

test('values: a loaded file keeps the order of its keys at every depth', () => {
	const loaded = { z: 1, tags: ['a'], type: 'json', b: 2, steps: [{ x: 1, url: 'x', note: 'n' }], name: 'x' };
	eqText(edit(fixture, loaded, nothing), loaded);
	const changed = edit(fixture, loaded, (values) => {
		values.name = 'y';
		values.steps[0].value.note = 'm';
	});
	eqText(changed, { ...loaded, steps: [{ x: 1, url: 'x', note: 'm' }], name: 'y' });
	const removed = edit(fixture, loaded, (values) => {
		delete values.tags;
	});
	eqText(removed, { z: 1, type: 'json', b: 2, steps: loaded.steps, name: 'x' });
});

test('values: a key in another case keeps its place', () => {
	const loaded = { Type: 'json', NAME: 'x' };
	eqText(edit(fixture, loaded, nothing), { type: 'json', name: 'x' });
});

test('values: a new key stands where the key order puts it among its neighbours', () => {
	const schema = kindOf(
		{
			a: ['s', { control: 'text' }],
			b: ['s', { control: 'text' }],
			c: ['s', { control: 'text' }],
			d: ['s', { control: 'text' }],
		},
		{ keyOrder: ['a', 'b', 'c', 'd'] },
	);
	const withKeys = (loaded, keys) => edit(schema, loaded, (values) => Object.assign(values, keys));
	// after the key before it, also in a file in another order
	eqText(withKeys({ d: '1', x: 1, a: '1' }, { b: '2' }), { d: '1', x: 1, a: '1', b: '2' });
	eqText(withKeys({ a: '1', x: 1, d: '1' }, { c: '2', b: '2' }), { a: '1', b: '2', c: '2', x: 1, d: '1' });
	// before the key after it
	eqText(withKeys({ x: 1, c: '1' }, { a: '2' }), { x: 1, a: '2', c: '1' });
	// among unknown keys only
	eqText(withKeys({ x: 1 }, { b: '2' }), { b: '2', x: 1 });
	// in an empty object
	eqText(withKeys({}, { d: '2', a: '2' }), { a: '2', d: '2' });
});

/* ---------- unknown ---------- */

test('values: the unknown paths, also below keys without an input', () => {
	const obj = {
		...REQUIRED,
		nme: 1,
		area: { lat: 1, zoom: 2 },
		steps: [{}, { wait: 1 }],
		extract: { a: 'h1', b: { css: 1 } },
		status: { when: 1 },
		tags: 'no list',
	};
	const { type } = fixture.root;
	eq(
		unknown(type, obj).map(({ path }) => path),
		['nme', 'area.zoom', 'steps[1].wait', 'extract.b.css', 'status.when'],
	);
	eq([unknown(type, REQUIRED), unknown(type, null)], [[], []]);
});

test('values: an unknown key comes with the key of the same object it resembles', () => {
	const node = { o: { name: 's', area: { o: { lat: 'f', radiusKm: 'f' } } } };
	eq(unknown(node, { nmae: 'x', area: { radius_km: 1, name: 'y' } }), [
		{ path: 'nmae', near: 'name' },
		{ path: 'area.radius_km', near: 'radiusKm' },
		{ path: 'area.name', near: '' },
	]);
});

/* ---------- the example instance of the core ---------- */

/* the kind of a file of an instance, or undefined */
function kindOfPath(path) {
	const [folder, name] = path.split('/');
	if (name) return { sources: 'source', inbox: 'inbox' }[folder];
	const kind = folder.replace(/(\.example)?\.json$/, '');
	return Object.hasOwn(ADDITIONS, kind) ? kind : undefined;
}

/* an entry with an input for every key */
function entryFor(type) {
	const keys = type.o || type.c;
	if (keys) return { control: 'object', fields: entriesFor(keys), ...(type.c?.selector && { short: 'selector' }) };
	if (type.l?.o) return { control: 'list', item: { fields: entriesFor(type.l.o) } };
	if (type.m) return { control: 'map', value: entryFor(type.m) };
	return { control: 'custom' };
}
const entriesFor = (keys) => Object.fromEntries(Object.entries(keys).map(([name, type]) => [name, entryFor(type)]));

const linesOf = (obj) => JSON.stringify(obj, null, 2).split('\n');

/* changes the first name in the values of a form, or the first text of a list; whether there was one */
function changeName(values) {
	for (const [key, value] of Object.entries(values)) {
		const isName = Array.isArray(values) || ['name', 'label', 'title', 'shortName'].includes(key);
		if (isName && typeof value === 'string') {
			values[key] = `${value} (changed)`;
			return true;
		}
		if (Array.isArray(value) || value?.value) {
			if (changeName(value.value ?? value)) return true;
		}
	}
	return false;
}

const eqSaved = (schema, obj) => eq(toFile(schema, toForm(schema, obj), obj), { file: obj, leftOut: [] });

if (window.CORE_EXAMPLES) {
	const examples = Object.entries(window.CORE_EXAMPLES)
		.map(([path, obj]) => ({ path, obj, kind: kindOfPath(path) }))
		.filter(({ kind }) => kind);

	test('values: the example instance has files to check', () => {
		ok(examples.length);
	});

	examples.forEach(({ path, obj, kind }) => {
		test(`values: ${path} is unchanged with an input for every key`, () => {
			eqSaved(resolve(kind, CURRENT_SCHEMA[kind], { root: entryFor(CURRENT_SCHEMA[kind]) }), obj);
		});
	});

	examples.forEach(({ path, obj, kind }) => {
		test(`values: ${path} is unchanged with its schema`, () => {
			eqSaved(resolve(kind, CURRENT_SCHEMA[kind], ADDITIONS[kind]), obj);
		});
		test(`values: one changed field of ${path} is one changed line`, () => {
			// Arrange
			const schema = resolve(kind, CURRENT_SCHEMA[kind], ADDITIONS[kind]);
			const before = linesOf(obj);
			// Act
			const after = linesOf(edit(schema, obj, (values) => ok(changeName(values), 'no field to change')));
			// Assert
			eq(after.length, before.length);
			eq(after.filter((line, i) => line !== before[i]).length, 1);
		});
	});
}
