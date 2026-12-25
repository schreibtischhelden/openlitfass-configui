/* What happens to an instance in an older format when it is loaded: the
   schema of its format, the question, and that keeping the format writes
   nothing newer. */
import { schemaPage } from '../../site/assets/form/page.js';
import { schemaFor, schemaOf } from '../../site/assets/instanceschema.js';
import * as M from '../../site/assets/migrations.js';
import { unknownFieldProblems } from '../../site/assets/pagefile.js';
import { CURRENT, VERSIONS } from '../../site/assets/schema/versions.js';
import * as WS from '../../site/assets/workspace.js';
import { eq, test } from '../sourcetest/harness.js';

const OLD = window.MIGRATION_CASES[0].before;
const UPDATED = window.MIGRATION_CASES[0].after;
const NEW = { 'instance.json': `{"schemaVersion":"${M.LATEST}","name":"Kiez"}` };

const entries = (files) => Object.keys(files).map((path) => ({ path: path, read: () => Promise.resolve(files[path]) }));

/* a user who always gives the same answer; `asked` holds the plans shown */
function user(answer) {
	const asked = [];
	const choose = async (plan) => {
		asked.push(plan);
		return answer;
	};
	return { asked: asked, choose: choose };
}

const load = (files, choose, replace = true) => WS.importEntries(entries(files), replace, undefined, choose);
const loaded = () => Object.fromEntries(WS.paths().map((path) => [path, WS.text(path)]));

test('schema choice: every version of the format has the schema of its last step', () => {
	eq(['0.9.0', '0.15.0', '0.15.9', '0.16.0', '0.16.3', '1.0.0'].map(M.schemaId), [
		'none',
		'none',
		'none',
		'0.16.0',
		'0.16.0',
		'0.16.0',
	]);
	eq(
		M.versions.map((version) => schemaFor(version).id),
		VERSIONS.slice(1).map((v) => v.id),
	);
});

test('schema choice: only an instance in an older format has an older schema', () => {
	const id = (config) => schemaOf(config === null ? {} : { 'instance.json': config }).id;
	eq(id('{}'), 'none');
	eq(id('{"schemaVersion":"0.15.2"}'), 'none');
	// current, newer, no version, no JSON, no instance.json
	eq([`{"schemaVersion":"${CURRENT}"}`, '{"schemaVersion":"9.0.0"}', '{"schemaVersion":"x"}', '{', null].map(id), [
		CURRENT,
		CURRENT,
		CURRENT,
		CURRENT,
		CURRENT,
	]);
});

test('schema choice: “update” loads the migrated files', async () => {
	// Arrange
	const { asked, choose } = user('update');
	// Act
	const report = await load(OLD, choose);
	const [files, schema, plan] = [loaded(), WS.schema().id, WS.migration()];
	WS.clear();
	// Assert
	eq([asked.length, asked[0].to], [1, M.LATEST]);
	eq(files, UPDATED);
	eq(
		report.updated,
		Object.keys(UPDATED)
			.filter((path) => UPDATED[path] !== OLD[path])
			.sort(),
	);
	eq([schema, plan], [CURRENT, null]);
});

test('schema choice: “keep” loads the files as they are, also after a reload', async () => {
	// Act
	await load(OLD, user('keep').choose);
	WS.restore();
	const now = [loaded(), WS.schema(), WS.formatKept(), WS.migration().to, WS.paths().some(WS.changed)];
	WS.clear();
	// Assert
	eq(now, [OLD, VERSIONS[0], true, M.LATEST, false]);
});

test('schema choice: cancelling leaves what was loaded', async () => {
	// Arrange
	await load(NEW, user(null).choose);
	// Act
	const report = await load(OLD, user(null).choose);
	const files = loaded();
	WS.clear();
	const first = await load(OLD, user(null).choose);
	const active = WS.active();
	// Assert
	eq([report.cancelled, files], [true, NEW]);
	eq([first.cancelled, active], [true, false]);
});

test('schema choice: a current instance and single files are not asked about', async () => {
	// Arrange
	const { asked, choose } = user(null);
	// Act
	await load(NEW, choose);
	WS.clear();
	await load({ 'categories.json': '{"categories":[],"fallback":"x"}' }, choose);
	const schema = WS.schema().id;
	WS.clear();
	// Assert
	eq([asked.length, schema], [0, CURRENT]);
});

test('schema choice: adding files asks again only with another instance.json', async () => {
	// Arrange
	await load(OLD, user('keep').choose);
	const { asked, choose } = user('keep');
	// Act and assert
	await load({ 'holidays.json': '{}' }, choose, false);
	eq([asked.length, WS.formatKept(), WS.has('holidays.json')], [0, true, true]);
	await load({ 'instance.json': '{"name":"Other"}' }, choose, false);
	eq([asked.length, WS.formatKept()], [1, true]);
	WS.migrate();
	eq(WS.formatKept(), false);
	WS.clear();
});

test('schema choice: a kept instance is checked with the fields of its format', async () => {
	// Arrange
	const files = Object.assign({}, OLD, {
		'instance.json': '{"name":"Kiez","language":"de","languages":["en"]}',
		'sources/a.json': '{"type":"ical","url":"https://example.org/a.ics","hours":"Mo-Fr 10:00-18:00"}',
	});
	const details = () => WS.check().map((p) => [p.path, p.detail]);
	// Act
	await load(files, user('keep').choose);
	const kept = details();
	const onPage = unknownFieldProblems('source', { hours: 'x' }, WS.schemaCore()).length;
	WS.migrate();
	const updated = details();
	WS.clear();
	// Assert
	eq(kept, [
		['instance.json', 'unknown field “languages” (did you mean “language”?)'],
		['sources/a.json', 'unknown field “hours”'],
	]);
	eq(onPage, 1);
	eq(updated, []);
});

test('schema choice: a page built from the schema takes the version of the instance', async () => {
	// Arrange
	const versionOf = async () => {
		const spec = schemaPage({ kind: 'categories' });
		await spec.prepare();
		const main = document.createElement('main');
		main.innerHTML = '<div data-cfg-form></div>';
		const ctx = { main: main, refresh: () => {} };
		spec.init(ctx);
		return ctx.version.id;
	};
	// Act
	const without = await versionOf();
	await load(OLD, user('keep').choose);
	const kept = await versionOf();
	WS.migrate();
	const updated = await versionOf();
	WS.clear();
	// Assert
	eq([without, kept, updated], [CURRENT, 'none', CURRENT]);
});
