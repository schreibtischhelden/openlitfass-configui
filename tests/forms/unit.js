/* Unit tests of what every form shares: the value of a field in the form
   and in the file (descriptors.js), the entries of a list editor
   (listitems.js), the file a page edits (pagefile.js) and the references
   between the files (missingrefs.js). */
import { formValue, putValue, topKeys } from '../../site/assets/descriptors.js';
import { clash, keepUnknownKeys, move, objectsOf } from '../../site/assets/listitems.js';
import { categoryNamesOf, filesUsing, missingRefs, placeKeysOf } from '../../site/assets/missingrefs.js';
import {
	extraKeys,
	fileNameProblems,
	fileText,
	parseObject,
	startFile,
	withExtras,
} from '../../site/assets/pagefile.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const put = (d, raw) => {
	const obj = {};
	putValue(obj, d, raw);
	return obj;
};

test('descriptors: a text goes to the key of the field, an empty one is left out', () => {
	eq(put({ name: 'label', key: 'site.label' }, 'Kiez'), { site: { label: 'Kiez' } });
	eq(put({ name: 'label' }, 'Kiez'), { label: 'Kiez' });
	eq(put({ name: 'label' }, ''), {});
});

test('descriptors: numbers, lists and lines are converted by type', () => {
	eq(put({ name: 'n', type: 'int' }, '12'), { n: 12 });
	eq(put({ name: 'n', type: 'int' }, 'x'), {});
	eq(put({ name: 'n', type: 'number' }, '1.5'), { n: 1.5 });
	eq(put({ name: 'n', type: 'number' }, ''), {});
	eq(put({ name: 'l', type: 'list' }, 'a, b ,c'), { l: ['a', 'b', 'c'] });
	eq(put({ name: 'l', type: 'intlist' }, '27, x, 28'), { l: [27, 28] });
	eq(put({ name: 'l', type: 'lines' }, 'a\n\nb'), { l: ['a', 'b'] });
});

test('descriptors: checkboxes become Booleans, choices and flags', () => {
	eq(put({ name: 'b', type: 'bool' }, ['on']), { b: true });
	eq(put({ name: 'b', type: 'bool' }, []), {});
	eq(put({ name: 'b', type: 'boolon' }, ['on']), {});
	eq(put({ name: 'b', type: 'boolon' }, []), { b: false });
	eq(put({ name: 'c', type: 'choices' }, ['x', 'y']), { c: ['x', 'y'] });
	eq(
		put(
			{ name: 'f', type: 'flags', flags: { Hours: 'origin.hours.unconfirmed', Season: 'origin.season.unconfirmed' } },
			['Season'],
		),
		{
			origin: { season: { unconfirmed: true } },
		},
	);
});

test('descriptors: the form shows what the file holds', () => {
	const boxes = () => ['on'];
	eq(formValue({ name: 'label', key: 'site.label' }, { site: { label: 'Kiez' } }, boxes), 'Kiez');
	eq(formValue({ name: 'l', type: 'list' }, { l: ['a', 'b'] }, boxes), 'a, b');
	eq(formValue({ name: 'l', type: 'lines' }, { l: ['a', 'b'] }, boxes), 'a\nb');
	eq(formValue({ name: 'b', type: 'bool' }, { b: true }, boxes), ['on']);
	eq(formValue({ name: 'b', type: 'bool' }, {}, boxes), []);
	eq(formValue({ name: 'b', type: 'boolon' }, {}, boxes), ['on']);
	eq(formValue({ name: 'b', type: 'boolon' }, { b: false }, boxes), []);
	eq(
		formValue(
			{ name: 'f', type: 'flags', flags: { Hours: 'origin.hours.unconfirmed' } },
			{ origin: { hours: { unconfirmed: true } } },
			boxes,
		),
		['Hours'],
	);
});

test('descriptors: topKeys gives the top-level keys, without the fields that are not in the file', () => {
	eq(
		topKeys([
			{ name: 'file_name', type: 'meta' },
			{ name: 'label' },
			{ name: 'lat', key: 'area.lat' },
			{ name: 'f', type: 'flags', flags: { Hours: 'origin.hours.unconfirmed' } },
		]),
		['label', 'area', 'origin'],
	);
});

test('listitems: unknown keys of an edited entry are kept', () => {
	eq(keepUnknownKeys({ name: 'new' }, { name: 'old', extra: 1, known: 2 }, ['name', 'known']), {
		name: 'new',
		extra: 1,
	});
});

test('listitems: clash finds another entry with the same key, not the edited one', () => {
	const items = [{ id: 'a' }, { id: 'b' }];
	eq(clash(items, { id: 'b' }, 'id', -1), 1);
	eq(clash(items, { id: 'b' }, 'id', 1), -1);
	eq(clash(items, { id: 'b' }, null, -1), -1);
});

test('listitems: move keeps track of the entry being edited', () => {
	const items = ['a', 'b', 'c'];
	eq(move(items, 0, 1, 0), 1);
	eq(items, ['b', 'a', 'c']);
	eq(move(items, 2, 1, 1), 2);
	eq(move(['a', 'b', 'c'], 0, 1, 2), 2);
});

test('listitems: objectsOf drops what is not an object', () => {
	eq(objectsOf([{ a: 1 }, null, 'x', 3]), [{ a: 1 }]);
	eq(objectsOf('x'), []);
});

test('pagefile: keys without an input are kept, dropped keys are not', () => {
	const extras = extraKeys({ name: 'n', custom: 1, status: {} }, ['name'], ['status']);
	eq(extras, { custom: 1 });
	eq(Object.keys(withExtras({ name: 'n' }, extras)), ['name', 'custom']);
	eq(withExtras({ custom: 2 }, extras), { custom: 2 });
});

test('pagefile: an imported file must be a JSON object', () => {
	eq(parseObject('\uFEFF{"a":1}'), { obj: { a: 1 } });
	ok(/^is not valid JSON/.test(parseObject('{').error));
	eq(parseObject('[1]'), { error: 'does not contain a JSON object.' });
	eq(fileText({ a: 1 }), '{\n  "a": 1\n}\n');
});

test('pagefile: a page of a folder starts with the requested file, else the one edited last', () => {
	const spec = { folder: 'sources/' };
	const has = (path) => path === 'sources/a.json' || path === 'sources/b.json';
	eq(startFile(spec, { active: false, requested: 'sources/a.json', stored: null, has: has }), null);
	eq(
		startFile(spec, { active: true, requested: 'sources/a.json', stored: 'sources/b.json', has: has }),
		'sources/a.json',
	);
	eq(startFile(spec, { active: true, requested: null, stored: 'sources/b.json', has: has }), 'sources/b.json');
	eq(startFile(spec, { active: true, requested: 'sources/x.json', stored: 'sources/b.json', has: has }), null);
	eq(startFile(spec, { active: true, requested: 'inbox/a.json', stored: null, has: () => true }), null);
});

test('pagefile: a page of one file opens it unless the user started over', () => {
	const spec = { file: 'places.json' };
	eq(startFile(spec, { active: true, requested: null, stored: null, has: () => true }), 'places.json');
	eq(startFile(spec, { active: true, requested: null, stored: '', has: () => true }), 'places.json');
	eq(startFile(spec, { active: true, requested: null, stored: null, has: () => false }), null);
});

test('pagefile: file names are letters, digits, “-”, “_” and “.”', () => {
	eq(fileNameProblems('my-source_1.x'), []);
	eq(fileNameProblems('').length, 1);
	eq(fileNameProblems('a b').length, 1);
});

test('references: filesUsing lists each file once', () => {
	const refs = [
		{ path: 'sources/a.json', value: 'music' },
		{ path: 'sources/a.json', value: 'music' },
		{ path: 'inbox/b.json', value: 'art' },
	];
	eq(filesUsing(refs, 'music'), ['sources/a.json']);
	eq(filesUsing(refs, ['music', 'art']), ['sources/a.json', 'inbox/b.json']);
	eq(filesUsing(refs, 'none'), []);
});

test('references: the names an instance offers', () => {
	eq(categoryNamesOf({ categories: [{ name: 'music' }, {}] }), ['music']);
	eq(placeKeysOf({ places: [{ id: 'hall', refs: ['Halle'] }, { refs: ['x'] }] }), ['hall', 'Halle', 'x']);
});

test('references: missing categories and places are reported, unknown categories only once', () => {
	const cats = { names: ['music'], from: 'categories.json' };
	const places = { names: ['hall'], from: 'places.json' };
	const catRefs = [
		{ where: 'Category', value: 'music' },
		{ where: 'Category', value: 'art' },
	];
	const placeRefs = [{ where: 'Place', value: 'bar' }];
	const problems = missingRefs(catRefs, placeRefs, cats, places);
	eq(problems.length, 2);
	ok(problems[0].indexOf('“art”') >= 0);
	ok(problems[1].indexOf('“bar”') >= 0);
	eq(missingRefs(catRefs, placeRefs, null, null).length, 1);
	eq(missingRefs([], placeRefs, null, null), []);
});
