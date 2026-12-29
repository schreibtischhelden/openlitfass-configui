/* Unit tests of a whole run of the test mode (sourcetest/run.js, config/). */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

test('run: past events and daysAhead are reported as dropped', () => {
	// Arrange
	const cfg = { type: 'json', daysAhead: 10, mapping: { title: { path: 't' }, date: { path: 'd' } } };
	const sample = JSON.stringify([
		{ t: 'old', d: '2031-01-01' },
		{ t: 'soon', d: '2031-03-05' },
		{ t: 'later', d: '2031-04-01' },
	]);
	// Act
	const r = ST.run(cfg, sample, { now: Date.UTC(2031, 2, 1, 12) });
	// Assert
	eq(r.error, '');
	eq(
		r.rows.map((x) => x.dropped),
		['in the past', '', 'after daysAhead (2031-03-11)'],
	);
});

test('run: a source without daysAhead takes that of the instance', () => {
	// Arrange
	const cfg = { type: 'json', mapping: { title: { path: 't' }, date: { path: 'd' } } };
	const sample = JSON.stringify([{ t: 'later', d: '2031-04-01' }]);
	const opts = { now: Date.UTC(2031, 2, 1, 12), daysAhead: 10 };
	const dropped = (more) => ST.run({ ...cfg, ...more }, sample, opts).rows[0].dropped;
	// Act and assert: a value of its own wins
	eq(dropped({}), 'after daysAhead (2031-03-11)');
	eq(dropped({ daysAhead: 60 }), '');
});

test('run: a regex that is invalid in Go fails the source, like the core (core #227)', () => {
	// Arrange
	const bad = [
		{ type: 'json', mapping: { title: { path: 't', regex: 'a(?=b)' } } },
		{ type: 'json', mapping: { title: { path: 't' }, price: { doorPath: 'p', doorRegex: '(' } } },
		{ type: 'json', mapping: { title: { path: 't' } }, include: [{ field: 'title', regex: '[' }] },
	];
	// Act and assert: also when no item reaches the rule
	bad.forEach((cfg) => {
		const r = ST.run(cfg, '[]', { now: Date.UTC(2031, 0, 1) });
		ok(r.error !== '', `${JSON.stringify(cfg)} gave no error`);
	});
});

test('run: presets are expanded like the core does', () => {
	// Arrange
	const preset = {
		name: 'p',
		params: { host: { required: true }, lang: { default: 'de' } },
		source: {
			type: 'json',
			url: 'https://{host}/api?l={lang}',
			itemsPath: 'items',
			mapping: { title: { path: 'name' }, date: { path: 'day' } },
			categoryMap: { A: 'B' },
		},
	};
	const file = {
		preset: 'p',
		params: { host: 'example.test' },
		mapping: { title: { regex: '^(\\w+)' } },
		categoryMap: { C: 'D' },
	};
	// Act
	const cfg = ST.expandPreset(file, preset);
	const r = ST.run(file, '{"items":[{"name":"Hallo Welt","day":"2031-02-02"}]}', {
		presets: { p: preset },
		now: Date.UTC(2031, 0, 1),
	});
	// Assert
	eq(cfg.url, 'https://example.test/api?l=de');
	eq(cfg.mapping.title, { path: 'name', regex: '^(\\w+)' });
	eq(cfg.categoryMap, { A: 'B', C: 'D' });
	eq(r.rows[0].event.title, 'Hallo');
	eq(ST.run({ preset: 'p' }, '[]', { presets: { p: preset } }).error, 'preset “p”: missing parameter(s) host.');
});

test('run: errors for samples the core can’t read', () => {
	eq(
		ST.run({ type: 'html', itemSelector: 'li' }, '<p>x</p>').error,
		'itemSelector “li” matched nothing in the sample.',
	);
	ok(ST.run({ type: 'json' }, '{').error.startsWith('parse json:'), 'json');
	ok(ST.run({ type: 'rss' }, '<rss>').error.startsWith('parse rss:'), 'rss');
	ok(ST.run({ type: 'wcs' }, '').error, 'wcs');
	ok(ST.run({ type: 'openlitfass' }, '').error, 'openlitfass');
});

test('a source with authEnv: the test mode says it never uses credentials', () => {
	// Arrange
	const cfg = {
		type: 'json',
		url: 'https://example.test/feed',
		authEnv: 'OL_AUTH_X',
		mapping: { title: { path: 't' } },
	};
	// Act
	const r = ST.run(cfg, '[{"t":"x"}]', { now: Date.UTC(2031, 0, 1) });
	// Assert
	ok(
		r.warnings.some((w) => w.includes('OL_AUTH_X') && w.includes('never uses credentials')),
		JSON.stringify(r.warnings),
	);
});
