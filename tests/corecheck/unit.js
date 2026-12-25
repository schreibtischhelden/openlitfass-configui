/* The check of a loaded instance (site/assets/corecheck.js): the cases of
   cases.json, which the core is held to as well (verdict_test.go), and what
   the loaded instance reports. The field list is held to the core in
   tests/schema/. */

import * as CORE from '../../site/assets/corecheck.js';
import { logChoices, SERVE_LIMITS as serveLimits } from '../../site/assets/kinds/instance/fields.js';
import { LATEST } from '../../site/assets/migrations.js';
import { HoursError, hoursProblem, parseHours } from '../../site/assets/openinghours.js';
import * as WS from '../../site/assets/workspace.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const CASES = window.CORECHECK_CASES || [];

const parsed = (value) => JSON.parse(JSON.stringify(value).split('{schemaVersion}').join(LATEST));
const entries = (files) =>
	Object.keys(files).map((path) => ({ path: path, read: () => Promise.resolve(JSON.stringify(parsed(files[path]))) }));

/* the day lists as the loaded instance hands them to the check */
function context(files, presets) {
	const holidays = files['holidays.json'] ? parsed(files['holidays.json']) : null;
	return {
		presets: presets,
		lists: holidays ? WS.dayLists(holidays) : null,
		listsBroken: !!holidays && WS.dayListProblems(holidays).length > 0,
	};
}

test('core check: the cases cover every kind of file, accepted and refused', () => {
	const seen = {};
	CASES.forEach((c) => {
		seen[`${CORE.kindOf(c.file)} ${c.want}`] = true;
	});
	eq(
		Object.keys(seen).sort(),
		['categories', 'inbox', 'instance', 'places', 'source'].reduce(
			(all, kind) => all.concat([`${kind} ok`, `${kind} rejected`]),
			[],
		),
	);
});

CASES.forEach((c) => {
	// the presets come with the core
	if (c.presets && !window.CORE_PRESETS) return;
	test(`core check: ${c.name}`, () => {
		// Act
		const problems = CORE.file(
			c.file,
			parsed(c.files[c.file]),
			context(c.files, c.presets ? window.CORE_PRESETS : undefined),
		);
		// Assert
		eq(problems.length ? 'rejected' : 'ok', c.want, problems.join('; ') || 'no problems');
	});
});

test('core check: an unknown field is named by its path, with the name it resembles', () => {
	eq(CORE.fields('instance', { name: 'Kiez', fuzzy_merge: true, analytics: 1 }), [
		'unknown field “fuzzy_merge” (did you mean “fuzzyMerge”?)',
		'unknown field “analytics”',
	]);
	eq(
		CORE.fields('source', { mapping: { title: { paht: 'name' } }, steps: [{ collect: { ids: { selektor: 'a' } } }] }),
		[
			'unknown field “mapping.title.paht” (did you mean “path”?)',
			'unknown field “steps[0].collect.ids.selektor” (did you mean “selector”?)',
		],
	);
	eq(CORE.fields('places', { places: [{ id: 'park' }, { adress: 'Am Park 1' }] }), [
		'unknown field “places[1].adress” (did you mean “address”?)',
	]);
});

test('core check: a name in another case is the field, as in encoding/json', () => {
	eq(CORE.fields('instance', { Name: 'Kiez', BASEURL: 'https://kiez.example.org' }), []);
});

test('core check: a value of the wrong type is named with the type it needs', () => {
	eq(CORE.fields('instance', { name: 5, staticPages: 'yes', fetchIntervalMinutes: 1.5, languages: 'de' }), [
		'“name” must be a text',
		'“staticPages” must be true or false',
		'“fetchIntervalMinutes” must be a whole number',
		'“languages” must be a list',
	]);
	eq(CORE.fields('inbox', { title: 'x', id: { any: 'thing' }, location: 'Park', price: { amount: '5' } }), [
		'“location” must be an object',
		'“price.amount” must be a number',
	]);
});

test('core check: a value from the page is a selector or an object', () => {
	eq(CORE.fields('source', { extract: { title: 'h2', link: { selector: 'a', attr: 'href' } } }), []);
});

test('core check: files the core does not read strictly are left alone', () => {
	eq(
		['holidays.json', 'sources/x.example.json', 'inbox/x.example.json', 'site/impressum.md', 'sources/sub/x.json'].map(
			CORE.kindOf,
		),
		['', '', '', '', ''],
	);
	eq(CORE.file('holidays.json', { anything: 1 }), []);
});

test('core check: a source with a preset is checked as far as the presets are known', () => {
	const preset = {
		name: 'widget',
		params: { host: { required: true }, lang: { default: 'de' } },
		source: { type: 'html', url: 'http://{host}/', authEnv: 'OL_AUTH_WIDGET' },
	};
	eq(CORE.source({ preset: 'widget', params: { host: 'example.org' } }, {}), []);
	eq(CORE.source({ preset: 'widget', params: { host: 'example.org' } }, { presets: { widget: preset } }), [
		'“authEnv”: credentials are only sent over https, so “url” must start with https://',
	]);
	eq(
		CORE.source(
			{ preset: 'widget', params: { host: 'example.org' }, url: 'https://example.org/' },
			{ presets: { widget: preset } },
		),
		[],
	);
	eq(CORE.source({ preset: 'other' }, { presets: { widget: preset } }), ['unknown preset “other”']);
	eq(CORE.source({ preset: '../x' }, {}), ['unknown preset “../x”']);
});

test('core check: opening hours give the reason the core gives', () => {
	const reason = (text) => {
		try {
			parseHours(text);
			return '';
		} catch (e) {
			if (!(e instanceof HoursError)) throw e;
			return e.message;
		}
	};
	eq(
		[
			'Mo-Fr 09:00-17:00; Sa 10:00-12:60',
			'Mo 10:00-12:00,',
			'week 1-10 Mo 10:00-12:00',
			'Mo-Fr 9-17',
			'Jan-',
			'Mo-',
			'Mo 24:00-02:00',
			'Mo 10:00',
			'Dec 24-Jan 2030',
			'Mo 12345',
		].map(reason),
		[
			'“Sa 10:00-12:60”: invalid time “12:60”',
			'“Mo 10:00-12:00,”: nothing after ","',
			'“week 1-10 Mo 10:00-12:00”: week numbers are not supported',
			'“Mo-Fr 9-17”: unexpected “9”',
			'“Jan-”: month or day expected after "-"',
			'“Mo-”: weekday expected after "-"',
			'“Mo 24:00-02:00”: a span cannot start at 24:00',
			'“Mo 10:00”: time span expected after 10:00',
			'“Dec 24-Jan 2030”: unexpected “2030”',
			'“Mo 12345”: invalid number “12345”',
		],
	);
	eq([parseHours('Mo-Fr 09:00-17:00').ph, parseHours('Mo-Fr 09:00-17:00; ph off').ph], [false, true]);
});

test('core check: the ranges are those of the instance form', () => {
	const ranges = {};
	CORE.ranges.forEach((r) => {
		ranges[r.key] = [r.min, r.max];
	});
	serveLimits.forEach((l) => eq(ranges[l.key], [l.min, l.max], l.key));
	eq(
		[CORE.choices.logFormat.slice().sort(), CORE.choices.logLevel.slice().sort()],
		[logChoices.logFormat.slice().sort(), logChoices.logLevel.slice().sort()],
	);
});

test('loaded instance: what stops the core is reported with file and field, and nothing is removed', async () => {
	// Arrange
	const files = {
		'instance.json': { schemaVersion: '{schemaVersion}', name: 'Kiez', fuzzy_merge: true, logLevel: 'trace' },
		'categories.json': { fallback: 'Sonstiges', categories: [{ name: 'Kino', icon: ['M0 0'] }] },
		'places.json': {
			types: [{ name: 'Park', icon: ['M0 0'] }],
			places: [{ id: 'park', name: 'Park', type: 'Park', hours: 'Mo-Fr 25:00-26:00' }],
		},
		'sources/verein.json': { type: 'ical', url: 'https://verein.example.org/termine.ics', auth_env: 'OL_AUTH_VEREIN' },
		'sources/vorlage.example.json': { anything: true },
		'inbox/fest.json': { titel: 'Sommerfest', date: '2999-06-20' },
	};
	await WS.importEntries(entries(files), true);
	// Act
	const problems = WS.check().map((p) => `${p.path} ${p.text}`);
	const kept = WS.get('instance.json').fuzzy_merge;
	WS.clear();
	// Assert
	eq(problems, [
		'instance.json stops openLitfass from starting: unknown field “fuzzy_merge” (did you mean “fuzzyMerge”?).',
		'instance.json stops openLitfass from starting: “logLevel” must be one of debug, info, warn, error.',
		'categories.json makes every fetch run fail: the fallback “Sonstiges” is not one of the categories.',
		'places.json keeps the site from being built: place “park”: hours: “Mo-Fr 25:00-26:00”: invalid time “25:00”.',
		'sources/verein.json makes openLitfass skip this source: unknown field “auth_env” (did you mean “authEnv”?).',
		'inbox/fest.json makes openLitfass leave this event out: unknown field “titel” (did you mean “title”?).',
		'inbox/fest.json makes openLitfass leave this event out: “title” is missing.',
	]);
	eq(kept, true);
});

test('loaded instance: a missing day list of an inbox event is reported once', async () => {
	await WS.importEntries(
		entries({
			'instance.json': { schemaVersion: '{schemaVersion}', name: 'Kiez' },
			'inbox/markt.json': { title: 'Markt', repeat: { dates: ['karneval'] } },
		}),
		true,
	);
	const problems = WS.check();
	WS.clear();
	eq(problems.length, 1, problems.map((p) => p.text).join(' | '));
	ok(problems[0].text.indexOf('karneval') >= 0, problems[0].text);
});

test('loaded instance: an instance in an older format is checked before it is migrated', async () => {
	await WS.importEntries(
		entries({
			'instance.json': { name: 'Kiez', fuzzy_merge: true },
			'inbox/fest.json': { titel: 'x', title: 'Fest', date: '2031-05-01' },
		}),
		true,
	);
	const problems = WS.check();
	const due = !!WS.migration();
	WS.clear();
	eq(
		[problems.map((p) => p.detail), due],
		[
			['unknown field “fuzzy_merge” (did you mean “fuzzyMerge”?)', 'unknown field “titel” (did you mean “title”?)'],
			true,
		],
	);
});

test('loaded instance: one in a format newer than the config UI knows is not checked', async () => {
	await WS.importEntries(
		entries({ 'instance.json': { schemaVersion: '99.0.0', name: 'Kiez', fuzzy_merge: true } }),
		true,
	);
	const problems = WS.check();
	WS.clear();
	eq(
		problems.map((p) => p.type),
		['format-newer'],
	);
});

test('core check: the day lists of holidays.json are checked by their types', () => {
	eq(CORE.fields('holidays', { ferien: ['05-01'] }), []);
	eq(CORE.fields('holidays', { ferien: 'not a list' }), ['“ferien” must be a list']);
	eq(CORE.file('holidays.json', { ferien: 'not a list' }), []);
});

test('loaded instance: sources with a preset are checked with the presets of the core', async () => {
	const preset = {
		name: 'widget',
		params: { host: { required: true } },
		source: { type: 'html', url: 'https://{host}/' },
	};
	await WS.importEntries(
		entries({
			'instance.json': { schemaVersion: '{schemaVersion}', name: 'Kiez' },
			'sources/a.json': { preset: 'widget' },
			'sources/b.json': { preset: 'gone', params: {} },
		}),
		true,
	);
	const without = WS.check();
	const withPresets = WS.check({ presets: { widget: preset } }).map((p) => `${p.path} ${p.text}`);
	WS.clear();
	eq(without, []);
	eq(withPresets, [
		'sources/a.json makes openLitfass skip this source: the preset “widget” needs the parameter host.',
		'sources/b.json makes openLitfass skip this source: unknown preset “gone”.',
	]);
});

test('corecheck: why opening hours cannot be read, nothing if they can', () => {
	eq(hoursProblem('Mo-Fr 10:00-18:00; Dec 24-26 off; PH off'), '');
	eq(hoursProblem('Su[1] 10:00-12:00'), '“Su[1] 10:00-12:00”: the n-th weekday of a month (Su[1]) is not supported');
	eq(hoursProblem(' '), 'no rules');
});
