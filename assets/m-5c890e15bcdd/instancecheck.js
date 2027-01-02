/* openLitfass config: the problems of a loaded instance, for the start
   page: files that are no JSON, the format version, what the core refuses
   (assets/corecheck.js, with the field names and types of the schema of the
   instance) and references across files. files: { path: text }.
   A problem is { path, type } and, by its type, what the start page words it
   from (workspaceui/problemtext.js): the kind of the file, and the field, code
   and values of the cause (assets/messages.js). path is the file, field the
   JSON path in it.
   Pure functions, no DOM. */
import * as CORE from './corecheck.js';
import { dayListProblems, dayLists } from './daylists.js';
import { isText, parsed, sortedPaths, THEME } from './instancefiles.js';
import { schemaOf } from './instanceschema.js';
import * as MIGRATIONS from './migrations.js';
import * as REFS from './references.js';
import { isBlank } from './schema/values.js';
import { coreOf } from './schema/versions.js';

function formatProblems(files) {
	const config = parsed(files, 'instance.json');
	if (!config) return [];
	const now = MIGRATIONS.status(config);
	if (now.state === 'invalid')
		return [{ path: 'instance.json', type: 'format-invalid', values: { latest: MIGRATIONS.LATEST } }];
	if (now.state === 'newer') return [{ path: 'instance.json', type: 'format-newer', values: { version: now.version } }];
	if (now.state === 'outdated' || !files[THEME]) return [];
	const names = MIGRATIONS.outdatedTokens(files[THEME], now.version);
	const list = Object.keys(names).map((name) => `${name} → ${names[name]}`);
	return list.length
		? [{ path: THEME, type: 'theme-names', values: { version: now.version, names: list.join(', ') } }]
		: [];
}

/* whether the fields can be checked: not in a format this config UI does not
   know, where the core reports only the format, nor before the schema of an
   older format is loaded */
function checkable(files) {
	const config = parsed(files, 'instance.json');
	const state = config ? MIGRATIONS.status(config).state : 'current';
	return (state === 'current' || state === 'outdated') && !!coreOf(schemaOf(files).id);
}

/* what the core refuses in the files. presets: the presets of the core by
   name, if known. */
function coreProblems(files, presets) {
	if (!checkable(files)) return [];
	const schema = coreOf(schemaOf(files).id);
	const holidays = parsed(files, 'holidays.json');
	const ctx = {
		schema: schema,
		presets: presets || undefined,
		lists: holidays ? dayLists(holidays) : null,
		listsBroken: files['holidays.json'] !== undefined && (!holidays || dayListProblems(holidays).length > 0),
	};
	const problems = [];
	sortedPaths(files).forEach((path) => {
		const kind = CORE.kindOf(path);
		const obj = kind ? parsed(files, path) : null;
		if (!obj) return;
		// day lists that do not exist are reported with the other references
		const fileCtx = kind === 'inbox' ? { schema: schema } : ctx;
		CORE.file(path, obj, fileCtx).forEach((cause) => problems.push(inFile(path, 'core', kind, cause)));
	});
	return problems;
}

/* a cause in a file as a problem of the instance */
const inFile = (path, type, kind, /** @type {import('./messages.js').Cause} */ { path: field, code, values }) => ({
	path,
	type,
	kind,
	field,
	code,
	values,
});

/* a source without an address to fetch from: the core loads it, but every
   fetch of it fails. A preset brings the address; a disabled source is not
   fetched. */
function addressProblems(files) {
	if (!checkable(files)) return [];
	return sortedPaths(files)
		.filter((path) => CORE.kindOf(path) === 'source')
		.filter((path) => {
			const source = parsed(files, path);
			return !!source && !source.preset && source.disabled !== true && isBlank(source.url);
		})
		.map((path) => inFile(path, 'core', 'source', { path: 'url', code: 'required' }));
}

/* a name a file takes from another one that does not have it */
const nameProblem = (type, code, r) =>
	inFile(r.path, type, CORE.kindOf(r.path), { path: r.field, code, values: { value: r.value } });

function categoryProblems(files) {
	const cats = REFS.categoryNames(files);
	const refs = REFS.categoryRefs(files);
	if (cats)
		return refs.filter((r) => cats.indexOf(r.value) < 0).map((r) => nameProblem('category', 'category-unknown', r));
	return refs.length ? [{ path: 'categories.json', type: 'categories-missing' }] : [];
}

function placeProblems(files) {
	const places = REFS.placeKeys(files);
	if (!places) return [];
	return REFS.placeRefs(files)
		.filter((r) => places.indexOf(r.value) < 0)
		.map((r) => nameProblem('place', 'place-unknown', r));
}

/* the mistakes of holidays.json and the names that are no list of it */
function holidayProblems(files) {
	const holidays = parsed(files, 'holidays.json');
	const found = holidays ? dayListProblems(holidays) : [];
	const own = found.map((cause) => inFile('holidays.json', 'holidays', 'holidays', cause));
	const lists = REFS.dayListNames(files) || [];
	const missing = REFS.dayListRefs(files)
		// the field check reports the day list places.json names
		.filter((r) => r.path !== 'places.json' && lists.indexOf(r.value) < 0)
		.map((r) => nameProblem('daylist', 'day-entry', r));
	return /** @type {Problem[]} */ (own).concat(missing);
}

/**
 * @typedef {{ path: string, type: string, kind?: string, field?: string, code?: string,
 *   values?: Record<string, any>, detail?: string }} Problem
 */

function problems(files, presets) {
	/** @type {Problem[]} */
	const invalid = sortedPaths(files)
		.filter((path) => !isText(path) && !parsed(files, path))
		.map((path) => ({ path: path, type: 'json' }));
	return invalid.concat(
		formatProblems(files),
		coreProblems(files, presets),
		addressProblems(files),
		categoryProblems(files),
		placeProblems(files),
		holidayProblems(files),
	);
}

export { problems };
