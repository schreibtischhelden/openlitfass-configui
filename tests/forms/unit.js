/* Unit tests of what the pages share: moving an entry of a list
   (listitems.js), the file a page edits (pagefile.js) and the references
   between the files (missingrefs.js). */
import { move } from '../../site/assets/listitems.js';
import { categoryNamesOf, filesUsing, missingRefs, placeKeysOf } from '../../site/assets/missingrefs.js';
import { fileNameProblems, fileText, parseObject, startFile } from '../../site/assets/pagefile.js';
import { eq, ok, test } from '../sourcetest/harness.js';

test('listitems: move keeps track of the entry being edited', () => {
	const items = ['a', 'b', 'c'];
	eq(move(items, 0, 1, 0), 1);
	eq(items, ['b', 'a', 'c']);
	eq(move(items, 2, 1, 1), 2);
	eq(move(['a', 'b', 'c'], 0, 1, 2), 2);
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
	const cats = { names: ['music'] };
	const places = { names: ['hall'] };
	const catRefs = [
		{ path: 'category', value: 'music' },
		{ path: 'categories[0]', value: 'art' },
	];
	const placeRefs = [{ path: 'place', value: 'bar' }];
	eq(missingRefs(catRefs, placeRefs, cats, places), [
		{ path: 'categories[0]', code: 'category-unknown', values: { value: 'art' } },
		{ path: 'place', code: 'place-unknown', values: { value: 'bar' } },
	]);
	eq(missingRefs(catRefs, placeRefs, null, null), [{ path: 'category', code: 'categories-unchecked' }]);
	eq(missingRefs([], placeRefs, null, null), []);
});
