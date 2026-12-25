/* Unit tests of the pure logic of the kinds of files
   (site/assets/kinds/<kind>/): what the forms report about a file and the
   values that differ between form and file. */

import { usageColumn } from '../../site/assets/instancerefs.js';
import { spec as categories } from '../../site/assets/kinds/categories/page.js';
import { categoriesRules, membersOf } from '../../site/assets/kinds/categories/rules.js';
import {
	daysInYear,
	daysText,
	easterSunday,
	listsOf,
	listsWith,
	renameInLists,
} from '../../site/assets/kinds/holidays/days.js';
import { spec as holidays } from '../../site/assets/kinds/holidays/page.js';
import { holidaysRules } from '../../site/assets/kinds/holidays/rules.js';
import { spec as inbox } from '../../site/assets/kinds/inbox/page.js';
import { spec as instance } from '../../site/assets/kinds/instance/page.js';
import { spec as places } from '../../site/assets/kinds/places/page.js';
import { placesRules, retype } from '../../site/assets/kinds/places/rules.js';
import { spec as source } from '../../site/assets/kinds/source/page.js';
import { KINDS } from '../../site/assets/pages.js';
import { type } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const iso = (dates) => dates.map((d) => d.toISOString().slice(0, 10));

// imported here and not through KINDS: headless Chrome with a virtual time budget does not wait for import()
const SPECS = { instance, categories, places, holidays, inbox, source };

test('kinds: every kind page has a spec', () => {
	eq(Object.keys(KINDS), Object.keys(SPECS));
	Object.keys(SPECS).forEach((page) => {
		const spec = SPECS[page];
		ok(typeof spec.build === 'function', `${page}: no spec with build`);
		ok(typeof spec.load === 'function', `${page}: no spec with load`);
		ok(typeof spec.validate === 'function', `${page}: no spec with validate`);
	});
});

test('categories: the fallback and the groups are checked', () => {
	eq(categoriesRules({ fallback: 'a', categories: [{ name: 'a' }, { name: 'b', group: 'a' }] }), []);
	eq(categoriesRules({ fallback: '', categories: [] }), []);
	const problems = categoriesRules({
		fallback: 'x',
		categories: [
			{ name: 'a', group: 'a' },
			{ name: 'b', group: 'none' },
			{ name: 'c', group: 'd' },
			{ name: 'd', group: 'e' },
			{ name: 'e' },
		],
	});
	eq(problems, [
		{ path: 'categories[0].group', text: 'Choose another category as “Group”, or leave it empty.', blocks: true },
		{ path: 'categories[1].group', text: 'Choose a category from the list as “Group”: “none” is none of them.' },
		{
			path: 'categories[2].group',
			text: 'Choose another “Group”: “d” is in a group itself, and groups are one level deep.',
		},
		{ path: 'fallback', text: 'Choose one of the categories as “Fallback category”: “x” is none of them.' },
	]);
	eq(membersOf([{ name: 'a' }, { name: 'b', group: 'a' }], 'a'), ['b']);
});

test('holidays: Easter Sunday', () => {
	eq(iso([easterSunday(2024), easterSunday(2025), easterSunday(2026)]), ['2024-03-31', '2025-04-20', '2026-04-05']);
});

test('holidays: the days of a list in a year, with lists in lists', () => {
	const lists = { fixed: ['05-01', '2026-12-24', '2027-01-06'], all: ['fixed', 'easter+1', 'all', 'nonsense'] };
	eq(iso(daysInYear(lists.all, lists, 2026)), ['2026-04-06', '2026-05-01', '2026-12-24']);
	eq(iso(daysInYear(['02-29'], {}, 2026)), []);
	eq(iso(daysInYear(['02-29'], {}, 2028)), ['2028-02-29']);
});

test('holidays: more than eight days are shortened', () => {
	const days = Array.from({ length: 10 }, (_, i) => new Date(Date.UTC(2026, 0, i + 1)));
	const text = daysText(days);
	eq(text.all.length, 10);
	ok(/, … \(10 days\)$/.test(text.shown));
	eq(daysText(days.slice(0, 2)).shown, '1 Jan, 2 Jan');
});

test('holidays: lists in lists of the rows of the form', () => {
	const rows = [
		{ key: 'a', value: ['05-01'] },
		{ key: 'b', value: ['a', ' a '] },
		{ key: 'c', value: 'no list' },
	];
	eq(listsWith(rows, 'a'), ['b']);
	renameInLists(rows, 'a', 'd');
	eq(listsOf(rows), { a: ['05-01'], b: ['d', 'd'], c: [] });
});

test('holidays: days and lists are accepted', () => {
	eq(holidaysRules({ a: ['05-01', '2026-12-24', '*-13', 'easter+1'], b: ['a', ' a '] }), []);
});

test('holidays: a name that looks like a day blocks the entry at the name', () => {
	eq(holidaysRules({ '12-25': ['05-01'] }), [
		{ path: '12-25', text: 'The name “12-25” looks like a day; pick another name.', blocks: true, ofName: true },
	]);
});

test('holidays: unknown entries and lists that include themselves', () => {
	const problems = holidaysRules({ a: ['a', 'nonsense'], b: ['c'], c: ['b'] });
	eq(
		problems.map((p) => [p.path, !!p.blocks]),
		[
			['a', true],
			['a', false],
			['b', false],
		],
	);
	ok(problems[2].text.includes('b → c → b'));
});

const TODAY = new Date(2026, 5, 1);
const TYPES = [{ name: 'Bühne' }];
const HALL = { id: 'hall', name: 'Beispiel-Halle', type: 'Bühne' };
/* the problems of a file with these places */
const ofPlaces = (places, more = {}) => placesRules({ types: TYPES, places, ...more }, TODAY);
/* path and whether it blocks, for one place with these keys */
const found = (more, file) => ofPlaces([{ ...HALL, ...more }], file).map(({ path, blocks }) => [path, !!blocks]);

test('places: a file without mistakes, an empty one and one of another shape', () => {
	const hours = { name: 'OpenStreetMap', checked: '2026-06-02' };
	eq(found({ lat: 0, lon: 9.5, hours: 'Mo-Fr 10:00-18:00; PH off', origin: { hours } }, { publicHolidays: 'x' }), []);
	eq(placesRules({}), []);
	eq(placesRules({ types: 'x', places: [null, 1] }), []);
});

test('places: the type is one of the types; without any it does not keep a place from being added', () => {
	eq(found({ type: 'Park' }), [['places[0].type', true]]);
	eq(found({ type: 'Park' }, { types: [] }), [['places[0].type', false]]);
	eq(found({ type: '' }), []);
});

test('places: coordinates come in pairs; the missing one is marked', () => {
	eq(found({ lat: 0 }), [['places[0].lon', false]]);
	eq(found({ lon: 9.5 }), [['places[0].lat', false]]);
});

test('places: hours the core cannot read, and PH without a day list', () => {
	eq(ofPlaces([{ ...HALL, hours: 'Mo 25:00-26:00' }]), [
		{ path: 'places[0].hours', text: 'Correct “Hours OSM”: “Mo 25:00-26:00”: “25:00” is not a time.' },
	]);
	eq(found({ hours: 'Mo 10:00-12:00; PH off' }), [['places[0].hours', false]]);
	eq(found({ hours: 'Mo 10:00-12:00 "PH"' }), []);
});

test('places: a ref is neither an ID nor the ref of another place', () => {
	eq(found({ refs: ['hall'] }), [['places[0].refs', true]]);
	const places = [
		{ ...HALL, refs: ['osm:way/1', 'park'] },
		{ ...HALL, id: 'park', refs: ['osm:way/1'] },
	];
	eq(
		ofPlaces(places).map(({ path, text }) => [path, text]),
		[
			['places[0].refs', 'Remove “park” from “Refs”: it leads to “park” already.'],
			['places[1].refs', 'Remove “osm:way/1” from “Refs”: it leads to “hall” already.'],
		],
	);
});

test('places: a source needs a detail with a value and a day that is not in the future', () => {
	const name = 'OpenStreetMap';
	const checked = (day) => found({ season: 'Mai', origin: { season: { name, checked: day } } });
	eq(checked('2026-06-02'), []);
	eq(checked('2026-06-03'), [['places[0].origin.season.checked', true]]);
	eq(checked('2026-02-30'), [['places[0].origin.season.checked', true]]);
	eq(found({ origin: { url: { name } } }), [['places[0].origin.url.name', true]]);
	eq(found({ phone: '1', origin: { phone: { name } } }), [['places[0].origin.phone.name', true]]);
});

test('places: renaming a type renames it in the places', () => {
	const list = [{ type: 'a' }, { type: 'b' }, { type: 'a' }];
	eq(retype(list, 'a', 'c'), 2);
	eq(
		list.map((place) => place.type),
		['c', 'b', 'c'],
	);
});

/* Enter in an input saves the entry it is in */
const enter = (input) =>
	input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

/* the page of places.json with a file in it; `open` opens an entry by the path of one of its fields */
async function withPlaces(file, use) {
	const main = document.createElement('div');
	main.innerHTML = '<div data-cfg-form></div>';
	document.body.append(main);
	const ctx = { main, refresh() {}, bound: 'places.json' };
	try {
		await places.prepare();
		places.init(ctx);
		places.load(ctx, file);
		await use({
			input: (path) => main.querySelector(`[name="${path}"]`),
			open: (path) => ctx.form.find(path, true),
			built: () => places.build(ctx),
			form: ctx.form,
		});
	} finally {
		main.remove();
	}
}

const PLACES_FILE = {
	note: 'x',
	types: [{ name: 'Bühne', icon: ['M0 0'], extra: 1 }],
	publicHolidays: 'feiertage',
	places: [
		{
			id: 'hall',
			name: 'Beispiel-Halle',
			type: 'Bühne',
			hours: 'Mo 10:00-12:00; PH off',
			lat: 0,
			origin: { hours: { name: 'OpenStreetMap', extra: 1 } },
			hoursRules: [{ off: true }],
			hoursView: [{ title: 'x' }],
			hoursViews: { en: [{ title: 'x' }] },
			extra: { a: 1 },
		},
	],
	holidayDates: ['2026-01-01'],
};

test('places: an unchanged file comes out as it is, a changed one keeps unknown and output keys', () =>
	withPlaces(PLACES_FILE, ({ open, input, built }) => {
		eq(built(), PLACES_FILE);
		open('places[0].name');
		type(input('places.*.season'), 'Mai');
		enter(input('places.*.season'));
		const [place] = PLACES_FILE.places;
		eq(built(), { ...PLACES_FILE, places: [{ ...place, season: 'Mai' }] });
	}));

test('places: a new type name reaches the places, also the open one', () =>
	withPlaces(PLACES_FILE, ({ open, input, built, form }) => {
		open('places[0].name');
		open('types[0].name');
		type(input('types.*.name'), 'Theater');
		enter(input('types.*.name'));
		eq(
			[built().types[0].name, built().places[0].type, input('places.*.type').value],
			['Theater', 'Theater', 'Theater'],
		);
		ok(form.find('places[0].type').isConnected, 'the open place stays open');
	}));

test('places: the ID follows the name of a new place until it is typed', () =>
	withPlaces(PLACES_FILE, ({ open, input }) => {
		type(input('places.*.name'), 'Grüne Bühne');
		eq(input('places.*.id').value, 'gruene-buehne');
		type(input('places.*.id'), 'open-air');
		type(input('places.*.name'), 'Bühne');
		eq(input('places.*.id').value, 'open-air');
		open('places[0].name');
		type(input('places.*.name'), 'Halle');
		eq(input('places.*.id').value, 'hall');
	}));

test('places: a place with refs that no file names is matched at run time, not unused', () => {
	const column = usageColumn(
		() => [{ path: 'sources/a.json', value: 'saal' }],
		({ value }) => [value.id, ...(value.refs || [])],
		({ value }) => !!value.refs?.length,
	);
	const says = (value) => column.render({ value });
	eq(says({ id: 'halle', refs: ['saal'] }), 'used in 1 file');
	eq(says({ id: 'park', refs: ['gruen'] }), 'matched at run time');
	eq(says({ id: 'platz', refs: [] }), 'not used');
});
