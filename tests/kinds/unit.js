/* Unit tests of the pure logic of the kinds of files
   (site/assets/kinds/<kind>/): what the forms report about a file and the
   values that differ between form and file. */

import { spec as categories } from '../../site/assets/kinds/categories/page.js';
import { categoriesRules, membersOf } from '../../site/assets/kinds/categories/rules.js';
import { forms } from '../../site/assets/kinds/forms.js';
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
import {
	coordinateProblems,
	inboxProblems,
	inboxRefs,
	paidPrice,
	priceChoice,
} from '../../site/assets/kinds/inbox/rules.js';
import { spec as instance } from '../../site/assets/kinds/instance/page.js';
import { instanceProblems } from '../../site/assets/kinds/instance/rules.js';
import { choiceOf, languagesOf, ownContact, withoutDefaults } from '../../site/assets/kinds/instance/values.js';
import { spec as places } from '../../site/assets/kinds/places/page.js';
import { placesRules, retype } from '../../site/assets/kinds/places/rules.js';
import { SOURCE_BY_TYPE } from '../../site/assets/kinds/source/fields.js';
import { spec as source } from '../../site/assets/kinds/source/page.js';
import { requestProblems } from '../../site/assets/kinds/source/requests.js';
import { ruleProblem, sourceProblems } from '../../site/assets/kinds/source/rules.js';
import {
	categoryAttributes,
	categoryMapItems,
	denyingNone,
	extractItems,
	extractMap,
	familyFriendlyNames,
	filterKeys,
	mappingOf,
	matchItems,
	presetParams,
	ruleItems,
	unknownForEach,
} from '../../site/assets/kinds/source/values.js';
import { KINDS } from '../../site/assets/pages.js';
import { type } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const iso = (dates) => dates.map((d) => d.toISOString().slice(0, 10));
const has = (problems, part) => problems.some((p) => p.indexOf(part) >= 0);

// imported here and not through KINDS: headless Chrome with a virtual time budget does not wait for import()
const SPECS = { instance, categories, places, holidays, inbox, source };

test('kinds: every kind page has a spec; the forms name only kind pages', () => {
	eq(Object.keys(KINDS), Object.keys(SPECS));
	Object.keys(SPECS).forEach((page) => {
		const spec = SPECS[page];
		ok(typeof spec.build === 'function', `${page}: no spec with build`);
		ok(typeof spec.load === 'function', `${page}: no spec with load`);
		ok(typeof spec.validate === 'function', `${page}: no spec with validate`);
	});
	Object.keys(forms).forEach((kind) => {
		forms[kind].forEach((form) => ok(form.page in KINDS, `forms of ${kind}: “${form.page}” is not a kind page`));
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

test('inbox: the price of the form and the choice a file stands for', () => {
	eq(paidPrice({ amount: '12.5', advance: '', door: 'x' }), { free: false, amount: 12.5 });
	eq(priceChoice(undefined), 'free');
	eq(priceChoice({ free: true }), 'free');
	eq(priceChoice({ free: false }), 'unknown');
	eq(priceChoice({ free: false, door: 5 }), 'paid');
});

test('inbox: coordinates come in pairs', () => {
	eq(coordinateProblems(undefined), []);
	eq(coordinateProblems({ lat: 52.5 }).length, 1);
	eq(coordinateProblems({ lat: 52.5, lng: 13.4 }), []);
});

test('inbox: a file needs a name, a title and a date', () => {
	const form = { stem: 'fest', price: 'free', amount: '' };
	eq(inboxProblems({ title: 'Fest', date: '2026-06-01' }, form, null), []);
	const problems = inboxProblems({}, { stem: '', price: 'free', amount: '' }, null);
	ok(has(problems, 'Give the file a name'));
	ok(has(problems, 'The title is required'));
	ok(has(problems, 'Give a date'));
	ok(
		has(
			inboxProblems({ title: 'Fest', date: '2026-06-01' }, { stem: 'a.example', price: 'free', amount: '' }, null),
			'.example.json',
		),
	);
});

test('inbox: a recurring event names days or known day lists', () => {
	const form = { stem: 'markt', price: 'free', amount: '' };
	const lists = { names: ['ferien'], from: 'holidays.json' };
	const event = (except) => ({ title: 'Markt', repeat: { weekdays: ['sa'], from: '2026-01-01', except: except } });
	eq(inboxProblems(event(['12-24', 'easter+1', 'ferien']), form, lists), []);
	ok(has(inboxProblems(event(['feiertage']), form, lists), 'neither a day nor a list in holidays.json'));
	eq(inboxProblems(event(['feiertage']), form, null), []);
	ok(has(inboxProblems(event(['not a day!']), form, lists), 'is not a day'));
	ok(
		has(
			inboxProblems({ title: 'Markt', date: '2026-06-01', repeat: { from: '2026-01-01' } }, form, lists),
			'leave the date empty',
		),
	);
});

test('inbox: the categories and the place a file refers to', () => {
	eq(inboxRefs({ category: 'music', categories: ['art'], place: 'hall' }), {
		catRefs: [
			{ where: 'Category', value: 'music' },
			{ where: 'Further categories', value: 'art' },
		],
		placeRefs: [{ where: 'Place', value: 'hall' }],
	});
	eq(inboxRefs({}), { catRefs: [], placeRefs: [] });
});

test('instance: defaults of the core are not written', () => {
	eq(
		withoutDefaults({
			baseUrl: 'https://example.org',
			userAgentContact: 'https://example.org',
			logClientIp: 'truncated',
			logFormat: 'text',
			logLevel: 'info',
		}),
		{ baseUrl: 'https://example.org' },
	);
	eq(withoutDefaults({ logLevel: 'debug', logFormat: 'json' }), { logLevel: 'debug', logFormat: 'json' });
});

test('instance: values the core takes in any case', () => {
	eq(languagesOf({ languages: [' EN ', 'de'] }), ['en', 'de']);
	eq(languagesOf({ languages: 'en' }), []);
	eq(choiceOf(' JSON ', 'text'), 'json');
	eq(choiceOf(undefined, 'text'), 'text');
	eq(ownContact({ baseUrl: 'https://a.example', userAgentContact: 'https://a.example' }), '');
	eq(ownContact({ baseUrl: 'https://a.example', userAgentContact: 'mailto:a@a.example' }), 'mailto:a@a.example');
});

test('instance: name, base URL, time zone and contact are checked', () => {
	const zones = ['Europe/Berlin'];
	const problems = instanceProblems(
		{ baseUrl: 'example.org', timezone: 'Mars/Olympus', userAgentContact: 'me (at) example' },
		zones,
	);
	ok(has(problems, 'Name is required'));
	ok(has(problems, 'Base URL must start with https://'));
	ok(has(problems, 'User-Agent contact'));
	ok(problems.length >= 4, 'the time zone is reported too');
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
		{ path: 'places[0].hours', text: 'Correct “Hours OSM”: “Mo 25:00-26:00”: invalid time “25:00”.' },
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

test('source: iCalendar and WCS share fields, each has its own', () => {
	const names = (type) => SOURCE_BY_TYPE[type].map((d) => d.name);
	ok(names('ical').indexOf('utc_times_as') >= 0);
	ok(names('wcs').indexOf('utc_times_as') < 0);
	ok(names('wcs').indexOf('wcs_type_ids') >= 0);
	ok(names('ical').indexOf('wcs_type_ids') < 0);
	eq(names('ical')[0], names('wcs')[0]);
	eq(Object.keys(SOURCE_BY_TYPE), ['ical', 'wcs', 'json', 'html']);
});

test('source: extract and mapping of the form and of the file', () => {
	const extract = { title: 'h2', link: { selector: 'a', attr: 'href' } };
	const items = extractItems(extract);
	eq(items, [
		{ name: 'title', selector: 'h2' },
		{ name: 'link', selector: 'a', attr: 'href' },
	]);
	eq(extractMap(items), extract);
	eq(extractItems(undefined), []);
	const mapping = {
		title: { path: 'title' },
		price: { amountPath: 'price' },
		start: { path: 'date', format: '02.01.2006' },
	};
	eq(ruleItems(mapping), [
		{ target: 'title', path: 'title' },
		{ target: 'start', path: 'date', format: '02.01.2006' },
	]);
	eq(mappingOf(ruleItems(mapping), { amountPath: 'price' }), mapping);
	eq(mappingOf([], {}), undefined);
});

test('source: filters of the form and of the file', () => {
	const obj = {
		include: [{ field: 'title', regex: 'a' }],
		exclude: [{ field: 'title', regex: 'b' }],
		categoryMap: { Musik: 'music' },
	};
	const matches = matchItems(obj);
	eq(matches, [
		{ kind: 'include', field: 'title', regex: 'a' },
		{ kind: 'exclude', field: 'title', regex: 'b' },
	]);
	const map = categoryMapItems(obj.categoryMap);
	eq(map, [{ from: 'Musik', to: 'music' }]);
	eq(filterKeys(matches, map, []), obj);
	eq(filterKeys([], [], [{ field: 'title', regex: 'x', category: 'art', extra: 1 }]), {
		categoryRules: [{ field: 'title', regex: 'x', category: 'art' }],
	});
	eq(matchItems({}), []);
});

test('source: family-friendly categories keep the other attributes of the file', () => {
	const loaded = { Kinder: { familyFriendly: true }, Theater: { familyFriendly: true, other: 1 }, Musik: { other: 2 } };
	eq(familyFriendlyNames(loaded), ['Kinder', 'Theater']);
	eq(categoryAttributes(loaded, ['Musik']), { Theater: { other: 1 }, Musik: { other: 2, familyFriendly: true } });
	eq(familyFriendlyNames(undefined), []);
	eq(denyingNone(['x']), ['', 'x']);
	eq(denyingNone(['', 'x']), ['', 'x']);
	eq(denyingNone(undefined), ['']);
});

test('source: preset parameters and unknown forEach keys', () => {
	eq(presetParams({ a: ' x ', b: '', c: undefined }), { a: 'x' });
	eq(unknownForEach({ var: 'ids', param: 'id', batch: 5, other: true }), { other: true });
});

test('source: rules of the field mapping', () => {
	eq(ruleProblem({ target: 'title', path: 'title' }), '');
	ok(ruleProblem({ target: 'price', path: 'x' }) !== '');
	ok(ruleProblem({ target: 'title' }) !== '');
	ok(ruleProblem({ target: 'title', path: 'x', equals: 'y' }) !== '');
	ok(ruleProblem({ target: 'title', path: 'x', format: 'y' }) !== '');
	eq(ruleProblem({ target: 'start', path: 'x', format: '2006-01-02' }), '');
});

test('source: a file with a URL and a type passes; name, URL and mapping are checked', () => {
	eq(sourceProblems({ type: 'ical', url: 'https://example.org/cal.ics' }, { stem: 'cal' }), []);
	const problems = sourceProblems(
		{ type: 'html', url: 'example.org', itemSelector: 'li, p' },
		{ stem: 'a b', pendingVariables: true },
	);
	ok(has(problems, 'The file name should only contain'));
	ok(has(problems, 'The URL must start with https://'));
	ok(has(problems, 'are not part of the file yet'));
	ok(has(problems, 'html: add the values'));
	ok(has(problems, 'Selector lists'));
	ok(has(problems, 'needs a rule for title'));
	ok(has(problems, 'needs a rule for start'));
});

test('source: an html rule may only read extracted values', () => {
	const obj = {
		type: 'html',
		url: 'https://example.org/',
		itemSelector: 'li',
		sectionSelector: 'h3',
		extract: { title: 'h2', day: '.day' },
		mapping: { title: { path: 'title' }, start: { template: '{section} {day|time}' } },
	};
	const problems = sourceProblems(obj, { stem: 'page' });
	eq(problems, ['start: “time” is not one of the extracted values.']);
});

test('source: a preset is checked for its parameters only', () => {
	const preset = { params: { id: { required: true, label: 'ID' } } };
	const form = { stem: 'p', preset: preset, presetsLoaded: true };
	eq(sourceProblems({ preset: 'infomax', params: { id: '7' } }, form), []);
	const problems = sourceProblems({ preset: 'infomax', params: { other: 'x' } }, form);
	eq(problems, ['Preset: “ID” is required.', 'Preset: “infomax” has no parameter “other”.']);
	eq(sourceProblems({ preset: 'gone' }, { stem: 'p', presetsLoaded: true }).length, 1);
	eq(sourceProblems({ preset: 'gone' }, { stem: 'p', presetsLoaded: false }), []);
});

test('source: a repeated request needs its variable and a place for it in the URL', () => {
	const steps = [{ url: 'https://example.org/list', collect: { ids: { selector: 'a', attr: 'href' } } }];
	eq(requestProblems({ url: 'https://example.org/e/{item}', steps: steps, forEach: { var: 'ids' } }), []);
	ok(has(requestProblems({ url: 'https://example.org/e', steps: steps, forEach: { var: 'ids' } }), 'needs {item}'));
	ok(has(requestProblems({ url: 'https://example.org/e/{item}', forEach: { var: 'ids' } }), 'no step collects “ids”'));
	ok(has(requestProblems({ url: 'https://example.org/e', forEach: {} }), 'give the variable'));
	eq(requestProblems({ url: 'https://example.org/{year}/{month}', forEach: { var: 'months' } }), []);
});
