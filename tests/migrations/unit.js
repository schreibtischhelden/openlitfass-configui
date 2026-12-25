/* Unit tests of site/assets/migrations.js and of what workspace.js makes of
   it. The before and after files of cases.json are also checked with the core
   (parity_test.go). */
import { spec as instanceSpec } from '../../site/assets/kinds/instance/page.js';
import * as M from '../../site/assets/migrations.js';
import * as WS from '../../site/assets/workspace.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const CASES = window.MIGRATION_CASES;
const THEME = 'site/css/theme.css';

const plan = (files) => M.plan(files, JSON.parse(files['instance.json']));
const state = (value) => M.status(value === undefined ? {} : { schemaVersion: value }).state;

CASES.forEach((c) => {
	test(`migration: ${c.name}`, () => {
		// Act
		const p = plan(c.before);
		// Assert: texts, so that the key order and line ends count
		eq(`${JSON.stringify(p.config, null, 2)}\n`, c.after['instance.json']);
		eq(p.theme, c.after[THEME] === undefined ? null : c.after[THEME]);
		eq(p.themeMissing, c.before[THEME] === undefined);
		eq(plan(c.after), null);
	});
});

test('migration: every step has a case that starts below it, the newest version is the last step', () => {
	// Arrange
	const starts = CASES.map((c) => M.status(JSON.parse(c.before['instance.json'])).version);
	// Act and assert
	M.versions.forEach((v) =>
		ok(
			starts.some((s) => M.compare(s, v) < 0),
			`no case for ${v}`,
		),
	);
	eq(M.versions.slice().sort(M.compare), M.versions);
	eq(M.LATEST, M.versions[M.versions.length - 1]);
});

test('migration: 0.16.0 lists every change by file and leaves its input alone', () => {
	// Arrange
	const before = JSON.stringify(CASES[0].before);
	const config = JSON.parse(CASES[0].before['instance.json']);
	// Act
	const p = M.plan(CASES[0].before, config);
	const changes = p.steps[0].changes;
	// Assert
	eq([p.from, p.to, p.steps.length], ['0.15.0', '0.16.0', 1]);
	eq(changes.filter((c) => c.path === THEME).length, 9);
	eq(changes.filter((c) => c.path === 'instance.json').length, 1);
	eq(JSON.stringify(CASES[0].before), before);
	eq(config, { name: 'Kiez', timezone: 'Europe/Berlin' });
});

test('migration: an empty language counts as missing', () => {
	eq(plan({ 'instance.json': '{"name":"x","language":" "}' }).config.language, 'de');
});

test('schemaVersion: compared as a version, not as text', () => {
	eq([undefined, null, '0.9.0', '0.15.9', '0.16.0', '0.16.1', '0.100.0', '1.0.0'].map(state), [
		'outdated',
		'outdated',
		'outdated',
		'outdated',
		'current',
		'newer',
		'newer',
		'newer',
	]);
	eq(['', '0.16', 'v0.16.0', '0.16.0-rc.1', 0.16].map(state), ['invalid', 'invalid', 'invalid', 'invalid', 'invalid']);
});

const entries = (files) => Object.keys(files).map((path) => ({ path: path, read: () => Promise.resolve(files[path]) }));

test('loaded instance: offers the migration and applies it only on request', async () => {
	// Arrange
	const other = '{"title":"x",  "date":"2031-01-01"}';
	await WS.importEntries(entries(Object.assign({ 'inbox/x.json': other }, CASES[0].before)), true);
	// Act and assert
	eq(WS.text(THEME), CASES[0].before[THEME]);
	eq(WS.migration().to, '0.16.0');
	eq(WS.text('instance.json'), CASES[0].before['instance.json']);
	eq(WS.migrate(), ['instance.json', THEME]);
	eq(
		[WS.text('instance.json'), WS.text(THEME), WS.text('inbox/x.json')],
		[CASES[0].after['instance.json'], CASES[0].after[THEME], other],
	);
	eq(WS.migration(), null);
	eq(WS.migrate(), []);
	WS.clear();
});

test('loaded instance: a theme with old names added after the migration is reported', async () => {
	// Arrange
	await WS.importEntries(entries(CASES[1].after), true);
	eq(WS.check(), []);
	// Act
	await WS.importEntries([{ path: 'theme.css', read: () => Promise.resolve(CASES[0].before[THEME]) }], false);
	const problems = WS.check();
	WS.clear();
	// Assert
	eq(
		problems.map((p) => p.path),
		[THEME],
	);
	ok(problems[0].text.indexOf('--color-fehler-500 → --color-danger-500') >= 0, problems[0].text);
});

test('loaded instance: the theme is found in a picked instance folder and in site/', async () => {
	for (const files of [
		{ 'kiez/instance.json': '{}', 'kiez/site/css/theme.css': 'a', 'kiez/public/css/theme.css': 'b' },
		{ 'site/css/theme.css': 'a', 'site/impressum.md': 'c' },
	]) {
		// Act
		await WS.importEntries(entries(files), true);
		const text = WS.text(THEME);
		WS.clear();
		// Assert
		eq(text, 'a');
	}
});

test('instance form: an outdated file is reported, a current one is not', () => {
	// Arrange
	const problems = (fields) => instanceSpec.validate(Object.assign({ name: 'x' }, fields));
	// Act and assert
	eq(problems({}).length, 1);
	eq(problems({ schemaVersion: M.LATEST }), []);
	eq(problems({ schemaVersion: 'x' }).length, 1);
});
