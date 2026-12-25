/* The parts of the form builder without a DOM: paths, texts and the checks
   by the schema (site/assets/form/). */
import { checkFile, placeOf } from '../../site/assets/form/checks.js';
import { intoIndex, intoKey } from '../../site/assets/form/paths.js';
import { entryName, hintOf, quoted } from '../../site/assets/form/wording.js';
import { resolve } from '../../site/assets/schema/resolve.js';
import { eq, test } from '../sourcetest/harness.js';

const field = (more) => ({ path: 'x', type: 's', textKeys: ['fixture.x'], when: [], control: 'text', ...more });
const schemaOf = (nodes, fields, more) => resolve('fixture', { o: nodes }, { migrated: true, fields, ...more });
const found = (schema, obj) => checkFile(schema, obj).map(({ path, text }) => `${path}: ${text}`);

test('form paths: the longest name that fits counts', () => {
	eq(intoKey('a.b.c', ['a', 'a.b']), { name: 'a.b', rest: 'c' });
	eq(intoKey('steps[1].url', ['steps']), { name: 'steps', rest: '[1].url' });
	eq(intoKey('stepsize', ['steps']), null);
});

test('form paths: an index and what is below it', () => {
	eq(
		[intoIndex('[12].name'), intoIndex('[0]'), intoIndex('name')],
		[{ index: 12, rest: 'name' }, { index: 0, rest: '' }, null],
	);
});

test('form texts: the hint names the default and the variable', () => {
	eq(hintOf(field({ default: 10, env: 'OL_X' })), 'Default: 10. Can be overridden on the server with OL_X.');
	eq(hintOf(field({ type: 'b', control: 'checkbox', default: false })), 'Default: off.');
	eq(hintOf(field({ default: ['a', 'b'] })), 'Default: a, b.');
	eq([hintOf(field({})), hintOf(field({ default: '' }))], ['', '']);
});

test('form texts: an entry is named by its unique field, else by its first text', () => {
	const item = { ...field({}), fields: { note: field({}), id: field({ unique: true }) } };
	eq(entryName(item, { note: 'n', id: 'i' }), 'i');
	eq(entryName(item, { note: 'n', id: '' }), 'n');
	eq([entryName(item, undefined), quoted('', 1), quoted('i', 1)], ['', 'Entry 2', '“i”']);
});

test('form checks: a required value, also in an entry and a map', () => {
	const schema = schemaOf(
		{ name: 's', rows: { l: { o: { id: 's' } } }, sets: { m: { o: { id: 's' } } } },
		{
			name: { control: 'text', required: true },
			rows: { control: 'list', required: true, item: { fields: { id: { control: 'text', required: true } } } },
			sets: { control: 'map', value: { control: 'object', fields: { id: { control: 'text', required: true } } } },
		},
	);
	eq(
		checkFile(schema, { name: '', rows: [], sets: {} }).map(({ path }) => path),
		['name', 'rows'],
	);
	eq(
		checkFile(schema, { name: 'n', rows: [{ id: 'a' }, { id: '' }], sets: { one: { id: '' } } }).map(
			({ path }) => path,
		),
		['rows[1].id', 'sets.one.id'],
	);
});

test('form checks: limits of numbers and texts', () => {
	const schema = schemaOf(
		{ whole: 'i', between: 'f', least: 'f', most: 'f', short: 's', code: 's', kind: 's' },
		{
			whole: { control: 'number' },
			between: { control: 'number', min: 1, max: 5 },
			least: { control: 'number', min: 1 },
			most: { control: 'number', max: 5 },
			short: { control: 'text', maxLength: 3 },
			code: { control: 'text', pattern: '[a-z]+' },
			kind: { control: 'select', choices: ['a', 'b'] },
		},
	);
	eq(checkFile(schema, { whole: 2, between: 5, least: 1, most: 5, short: 'abc', code: 'x', kind: 'a' }), []);
	eq(found(schema, { whole: 1.5, between: 6, least: 0, most: 6, short: 'abcd', code: 'x1', kind: 'c' }), [
		'whole: Enter “whole” as a whole number.',
		'between: Enter a number from 1 to 5 for “between”.',
		'least: Enter a number of at least 1 for “least”.',
		'most: Enter a number of at most 5 for “most”.',
		'short: Shorten “short” to at most 3 characters.',
		'code: Correct “code”: it does not have the expected form.',
		'kind: Choose one of the listed values for “kind”; the file has “c”.',
	]);
});

test('form checks: a value of another type is reported with what to enter', () => {
	const schema = schemaOf(
		{ n: 'i', u: 'u', b: 'b', s: 's', l: { l: 's' }, o: { o: { a: 's' } } },
		{
			n: { control: 'number', min: 1 },
			u: { control: 'number' },
			b: { control: 'checkbox' },
			s: { control: 'text' },
			l: { control: 'lines' },
			o: { control: 'object', fields: { a: { control: 'text', required: true } } },
		},
	);
	eq(found(schema, { n: 'many', u: -1, b: 'yes', s: 1, l: 'a', o: 'text' }), [
		'n: Enter “n” as a whole number.',
		'u: Enter a number of at least 0 for “u”.',
		'b: Tick or clear “b”: the file has another value there.',
		's: Enter “s” as text.',
		'l: Enter “l” anew: the file has no list there.',
		'o: Enter “o” anew: the file has another kind of value there.',
	]);
});

test('form checks: of two entries with the same unique value the later one is reported', () => {
	const schema = schemaOf(
		{ rows: { l: { o: { id: 's' } } } },
		{ rows: { control: 'list', item: { fields: { id: { control: 'text', unique: true } } } } },
	);
	eq(found(schema, { rows: [{ id: 'a' }, { id: 'a' }, { id: '' }, { id: '' }] }), [
		'rows[1].id: Choose another “rows.*.id”: there is already an entry “a”.',
	]);
});

test('form checks: what a condition hides is not checked', () => {
	const schema = schemaOf(
		{ type: 's', url: 's', path: 's' },
		{
			type: { control: 'text' },
			url: { control: 'text', section: 'web', required: true },
			path: { control: 'text', required: true, when: { key: 'type', in: ['file'] } },
		},
		{ sections: [{ id: 'web', when: { key: 'type', in: ['web'] } }] },
	);
	eq(checkFile(schema, { type: 'other' }), []);
	eq(
		checkFile(schema, { type: 'file' }).map(({ path }) => path),
		['path'],
	);
	eq(
		checkFile(schema, { type: 'web' }).map(({ path }) => path),
		['url'],
	);
});

test('form checks: an optional group without values is not checked', () => {
	const schema = schemaOf(
		{ area: { o: { lat: 'f' } } },
		{ area: { control: 'object', fields: { lat: { control: 'number', required: true } } } },
	);
	eq([checkFile(schema, {}), checkFile(schema, { area: {} })], [[], []]);
});

test('form checks: the place of a problem names its groups and entries', () => {
	const schema = schemaOf(
		{ rows: { l: { o: { id: 's', area: { o: { lat: 'f' } } } } }, sets: { m: 's' }, name: 's' },
		{
			name: { control: 'text' },
			rows: {
				control: 'list',
				item: {
					fields: { id: { control: 'text' }, area: { control: 'object', fields: { lat: { control: 'number' } } } },
				},
			},
			sets: { control: 'map', value: { control: 'text' } },
		},
	);
	const file = { name: 'n', rows: [{ id: 'one' }, {}], sets: { 'a.b': 'c' } };
	eq(placeOf(schema, file, 'name'), []);
	eq(placeOf(schema, file, 'rows[0].area.lat'), ['“one”', 'rows.*.area']);
	eq(placeOf(schema, file, 'rows[1].id'), ['Entry 2']);
	eq(placeOf(schema, file, 'sets.a.b'), ['“a.b”']);
	eq(placeOf(schema, file, 'gone.x'), []);
});
