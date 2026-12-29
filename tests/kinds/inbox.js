/* The page of inbox/<name>.json (site/assets/kinds/inbox/): its rules, the
   price, and the form with the real schema. */
import { spec as inboxPage } from '../../site/assets/kinds/inbox/page.js';
import { priceChoice, priceWidget } from '../../site/assets/kinds/inbox/price.js';
import { inboxRules } from '../../site/assets/kinds/inbox/rules.js';
import { inbox } from '../../site/assets/schema/fields/inbox.js';
import { resolve } from '../../site/assets/schema/resolve.js';
import { CURRENT_SCHEMA } from '../../site/assets/schema/versions.js';
import { errorsOf, type, withForm } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

/** @type {Record<string, any>} */
const spec = inboxPage;
const UNKNOWN = { dayLists: null, categories: null, places: null };
const EVENT = { title: 'Nachbarschaftsfest', date: '2027-06-12' };
const WEEKLY = { weekdays: ['sa'], from: '2027-01-01' };

/* what the rules say, as “path: text” */
const problemsOf = (file, { name = 'fest', known = {} } = {}) =>
	inboxRules(file, { file_name: name }, { ...UNKNOWN, ...known }).map(({ path, text }) => `${path}: ${text}`);
const pathsOf = (file) => inboxRules(file, { file_name: 'fest' }, UNKNOWN).map(({ path }) => path);

const schema = resolve('inbox', CURRENT_SCHEMA.inbox, inbox);
const withEvent = (file, use) =>
	withForm(schema, { widgets: { price: priceWidget } }, (form) => {
		form.load(file, { reveal: true });
		return use(form);
	});
const fileOf = (form) => form.content().file;
const radio = (form, value) => form.element.querySelector(`[name="price"][value="${value}"]`);

/* ---------- rules ---------- */

test('inbox: a single event has nothing to report', () => {
	eq(problemsOf({ ...EVENT, startTime: '22:00', endTime: '02:00' }), []);
});

/* what is wrong, the file, the fields it is reported at */
/** @type {[string, any, string[]][]} */
const WRONG = [
	['no date', { title: 'Fest' }, ['date']],
	['an end without a start', { ...EVENT, endTime: '18:00' }, ['endTime']],
	['one coordinate', { ...EVENT, location: { lat: 52.5 } }, ['location.lng']],
	['the other coordinate', { ...EVENT, location: { lng: 13.4 } }, ['location.lat']],
	['a price of null', { ...EVENT, price: null }, ['price']],
	['an amount next to a door price', { ...EVENT, price: { free: false, amount: 5, door: 8 } }, ['price.amount']],
	['a door price of 0', { ...EVENT, price: { free: false, advance: 5, door: 0 } }, ['price.door']],
	['a date and a recurrence', { ...EVENT, repeat: WEEKLY }, ['date']],
	['a recurrence without days', { title: 'Markt', repeat: { except: ['12-24'] } }, ['repeat.weekdays']],
	['weekdays without a start', { title: 'Markt', repeat: { weekdays: ['sa'] } }, ['repeat.from']],
	['a season without an end', { title: 'Markt', repeat: { ...WEEKLY, from: '04-01' } }, ['repeat.until']],
	['two forms of a period', { title: 'Markt', repeat: { ...WEEKLY, until: '09-30' } }, ['repeat.until']],
	['an end before the start', { title: 'Markt', repeat: { ...WEEKLY, until: '2026-12-31' } }, ['repeat.until']],
	['no day', { title: 'Markt', repeat: { ...WEEKLY, except: ['12-24', '24.12.'] } }, ['repeat.except[1]']],
];
WRONG.forEach(([what, file, paths]) => {
	test(`inbox: reports ${what} at its field`, () => eq(pathsOf(file), paths));
});

test('inbox: a season across the turn of the year is fine', () => {
	eq(problemsOf({ title: 'Markt', repeat: { weekdays: ['sa'], from: '10-01', until: '03-31' } }), []);
});

test('inbox: days can be lists the instance has', () => {
	const event = (day) => ({ title: 'Markt', repeat: { dates: [day] } });
	const known = { dayLists: { names: ['ferien'], from: 'holidays.json' } };
	eq(problemsOf(event('ferien'), { known }), []);
	eq(problemsOf(event('feiertage'), { known }), [
		'repeat.dates[0]: Correct “Additional dates”: “feiertage” is neither a day (YYYY-MM-DD, MM-DD, *-DD, easter±N) nor a list in holidays.json.',
	]);
	eq(problemsOf(event('feiertage')), []);
});

test('inbox: unknown categories and places are reported at their fields', () => {
	const known = {
		categories: { names: ['Markt'], from: 'categories.json' },
		places: { names: ['marktplatz'], from: 'places.json' },
	};
	eq(problemsOf({ ...EVENT, category: 'Markt', place: 'marktplatz' }, { known }), []);
	eq(problemsOf({ ...EVENT, category: 'Fest', categories: ['Markt', 'Tanz'], place: 'park' }, { known }), [
		'category: Choose a category of categories.json as “Category”, or add “Fest” to it.',
		'categories[1]: Choose a category of categories.json as “Further categories”, or add “Tanz” to it.',
		'place: Choose an id or ref of places.json as “Place”, or add “park” to it.',
	]);
});

test('inbox: without known categories there is one note', () => {
	eq(pathsOf({ ...EVENT, category: 'Fest', categories: ['Markt', 'Tanz'], place: 'park' }), ['category']);
});

test('inbox: a template is not read by the core', () => {
	eq(problemsOf(EVENT, { name: 'fest.example' }), [
		'file_name: Choose a “File name” that does not end in “.example”: such files are not read.',
	]);
	eq(problemsOf(EVENT, { name: '.json' }), ['file_name: Give the file a name.']);
	eq(problemsOf(EVENT, { name: '' }), []);
});

test('inbox: values of another type do not stop the check', () => {
	const file = { title: 1, date: 2, category: 3, categories: 'Markt', location: null, price: 5, repeat: 'weekly' };
	ok(Array.isArray(problemsOf(file)));
	ok(Array.isArray(problemsOf({ ...file, repeat: { weekdays: 'mo', dates: 'x', except: 1 }, location: 'Park' })));
});

/* ---------- the price ---------- */

test('inbox: the choice a price stands for', () => {
	const prices = [undefined, null, { free: true }, { free: true, amount: 5 }, { free: false }, {}, { amount: 5 }];
	eq(prices.map(priceChoice), ['unknown', 'unknown', 'free', 'free', 'unknown', 'unknown', 'paid']);
});

/** @type {any[]} */
const PRICES = [
	null,
	{},
	{ free: true },
	{ free: false },
	{ amount: 5 },
	{ free: false, amount: 5, door: 8, currency: 'EUR' },
];
PRICES.forEach((price) => {
	test(`inbox: a price of ${JSON.stringify(price)} stays as loaded`, () =>
		withEvent({ ...EVENT, price }, (form) => {
			type(form.find('title'), 'Straßenfest');
			eq(fileOf(form), { title: 'Straßenfest', date: EVENT.date, price });
		}));
});

test('inbox: the price follows the choice and the amounts', () =>
	withEvent(EVENT, (form) => {
		const amounts = form.find('price.amount').closest('.cfg-fields');
		ok(amounts.hidden, 'the amounts of a new event are shown');
		radio(form, 'paid').click();
		ok(!amounts.hidden, 'the amounts are hidden');
		eq(form.problems()[0].text, 'Price: Enter an amount, an advance or a door price, or choose “unknown”.');
		ok(form.problems()[0].field === form.find('price.amount'), 'the problem does not lead to the amount');
		type(form.find('price.advance'), '11.34');
		eq([fileOf(form).price, form.problems()], [{ advance: 11.34 }, []]);
		radio(form, 'unknown').click();
		eq(fileOf(form), EVENT);
		radio(form, 'free').click();
		eq(fileOf(form), { ...EVENT, price: { free: true } });
	}));

test('inbox: a price below 0 is reported at the price', () =>
	withEvent({ ...EVENT, price: { free: false, door: -1 } }, (form) => {
		eq(errorsOf(form.element).length, 1);
		eq(form.find('price.door').getAttribute('aria-invalid'), 'true');
		eq(form.find('price.amount').getAttribute('aria-invalid'), 'false');
	}));

test('inbox: an unknown key of the price survives a change', () =>
	withEvent({ ...EVENT, price: { free: false, amount: 5, currency: 'EUR' } }, (form) => {
		type(form.find('price.amount'), '6');
		eq(fileOf(form).price, { free: false, amount: 6, currency: 'EUR' });
	}));

/* ---------- the form ---------- */

test('inbox: a time the browser cannot show stands as text', () =>
	withEvent({ ...EVENT, startTime: '18:00', endTime: '24:00' }, (form) => {
		const [start, end] = ['startTime', 'endTime'].map((path) => form.find(path));
		eq([start.type, start.value, end.type, end.value], ['time', '18:00', 'text', '24:00']);
		eq(errorsOf(form.element), ['Enter “End time” as HH:MM, up to 23:59.']);
		eq(fileOf(form).endTime, '24:00');
	}));

test('inbox: the period shows with weekdays only', () =>
	withEvent({ title: 'Markt', repeat: { dates: ['12-06'] } }, (form) => {
		const isShown = () => !form.find('repeat.from').closest('.cfg-field').hidden;
		eq(isShown(), false);
		form.find('repeat.weekdays').click();
		form.update();
		eq(isShown(), true);
		type(form.find('repeat.from'), '2027-01-01');
		eq(fileOf(form).repeat, { weekdays: ['mo'], from: '2027-01-01', dates: ['12-06'] });
		type(form.find('repeat.dates'), '12-06, easter+1');
		eq(fileOf(form).repeat.dates, ['12-06', 'easter+1']);
	}));

test('inbox: 0 days ahead stand for the default, as in the core, and stay in the file', async () => {
	for (const [daysAhead, paths] of /** @type {[number, string[]][]} */ ([
		[0, []],
		[1, []],
		[-1, ['repeat.daysAhead']],
	])) {
		const event = { title: 'Markt', repeat: { ...WEEKLY, daysAhead } };
		await withEvent(event, (form) => {
			eq(
				form.problems().map(({ path }) => path),
				paths,
			);
			eq(fileOf(form), event);
		});
	}
});

test('inbox: keys without an input and unknown ones survive a change', () => {
	const kept = {
		id: 7,
		source: 'inbox',
		sources: ['inbox'],
		aliases: ['altes-fest'],
		placeId: 'marktplatz',
		imported: true,
		lastSeen: '2027-01-01T00:00:00Z',
		note: 'x',
	};
	const nested = { location: { name: 'Marktplatz', floor: 2 }, repeat: { ...WEEKLY, note: 'y' } };
	return withEvent({ ...EVENT, ...nested, ...kept }, (form) => {
		type(form.find('location.name'), 'Stadtpark');
		type(form.find('repeat.from'), '2027-02-01');
		eq(fileOf(form), {
			...EVENT,
			...kept,
			location: { name: 'Stadtpark', floor: 2 },
			repeat: { ...WEEKLY, from: '2027-02-01', note: 'y' },
		});
	});
});

test('inbox: date and title make the file name until the user types one', async () => {
	// Arrange
	const main = document.createElement('div');
	main.innerHTML = '<div data-cfg-form></div>';
	document.body.append(main);
	/** @type {any} */
	const ctx = { main, refresh() {} };
	const name = () => spec.file({}, ctx);
	try {
		await spec.prepare();
		spec.init(ctx);
		eq(name(), 'event.json');
		// Act and assert
		type(ctx.form.find('title'), 'Frühlingsfest');
		type(ctx.form.find('date'), '2027-04-10');
		eq(name(), '2027-04-10-fruehlingsfest.json');
		type(ctx.form.find('file_name'), 'fest');
		type(ctx.form.find('title'), 'Sommerfest');
		eq([name(), spec.meta(ctx)], ['fest.json', { file: 'fest' }]);
		spec.imported(ctx, 'markt.json');
		type(ctx.form.find('title'), 'Markt');
		eq(name(), 'markt.json');
		spec.cleared(ctx);
		type(ctx.form.find('title'), 'Flohmarkt');
		eq(name(), '2027-04-10-flohmarkt.json');
	} finally {
		main.remove();
	}
});
