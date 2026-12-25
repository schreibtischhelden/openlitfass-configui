/* openLitfass config: the problems of a loaded instance, for the start
   page: files that are no JSON, the format version, what the core refuses
   (assets/corecheck.js, with the field names and types of the schema of the
   instance) and references across files. files: { path: text }.
   A problem is { path, type, text } and, by its type, what the start page
   words it from (workspaceui/problemtext.js): kind, detail, where, value.
   Pure functions, no DOM. */
import * as CORE from './corecheck.js';
import { dayListProblems, dayLists } from './daylists.js';
import { isText, parsed, sortedPaths, THEME } from './instancefiles.js';
import { schemaOf } from './instanceschema.js';
import * as MIGRATIONS from './migrations.js';
import * as REFS from './references.js';
import { coreOf } from './schema/versions.js';

function formatProblems(files) {
	const config = parsed(files, 'instance.json');
	if (!config) return [];
	const now = MIGRATIONS.status(config);
	if (now.state === 'invalid')
		return [
			{
				path: 'instance.json',
				type: 'format-invalid',
				value: now.version,
				text:
					'has an invalid schemaVersion (' +
					JSON.stringify(now.version) +
					'); it must be a version such as “' +
					MIGRATIONS.LATEST +
					'”.',
			},
		];
	if (now.state === 'newer')
		return [
			{
				path: 'instance.json',
				type: 'format-newer',
				value: now.version,
				text:
					'has the format of openLitfass ' +
					now.version +
					', which is newer than this config UI knows (' +
					MIGRATIONS.LATEST +
					'). Fields it does not know are kept, but not checked.',
			},
		];
	if (now.state === 'outdated' || !files[THEME]) return [];
	const names = MIGRATIONS.outdatedTokens(files[THEME], now.version);
	const list = Object.keys(names).map((name) => `${name} → ${names[name]}`);
	return list.length
		? [
				{
					path: THEME,
					type: 'theme-names',
					value: now.version,
					detail: list.join(', '),
					text:
						'uses names that openLitfass ' +
						now.version +
						' no longer has, so these colours have no effect. Rename them: ' +
						list.join(', ') +
						'.',
				},
			]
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
		CORE.file(path, obj, fileCtx).forEach((text) =>
			problems.push({
				path: path,
				type: 'core',
				kind: kind,
				detail: text,
				text: `${CORE.effect(kind)}: ${text}.`,
			}),
		);
	});
	return problems;
}

function categoryProblems(files) {
	const cats = REFS.categoryNames(files);
	const refs = REFS.categoryRefs(files);
	if (cats)
		return refs
			.filter((r) => cats.indexOf(r.value) < 0)
			.map((r) => ({
				path: r.path,
				type: 'category',
				where: r.where,
				value: r.value,
				text: `${r.where}: “${r.value}” is not a category in categories.json (shown with the fallback icon).`,
			}));
	return refs.length
		? [
				{
					path: 'categories.json',
					type: 'categories-missing',
					text: 'is missing; the categories of sources and inbox events cannot be checked.',
				},
			]
		: [];
}

function placeProblems(files) {
	const places = REFS.placeKeys(files);
	if (!places) return [];
	return REFS.placeRefs(files)
		.filter((r) => places.indexOf(r.value) < 0)
		.map((r) => ({
			path: r.path,
			type: 'place',
			where: r.where,
			value: r.value,
			text: `${r.where}: “${r.value}” is not an id or ref in places.json.`,
		}));
}

/* the mistakes of holidays.json and the names that are no list of it */
function holidayProblems(files) {
	const holidays = parsed(files, 'holidays.json');
	const found = holidays ? dayListProblems(holidays) : [];
	/** @type {Problem[]} */
	const own = found.map((text) => ({ path: 'holidays.json', type: 'holidays', detail: text, text: text }));
	const lists = REFS.dayListNames(files) || [];
	const missing = REFS.dayListRefs(files)
		// the field check reports the day list places.json names
		.filter((r) => r.path !== 'places.json' && lists.indexOf(r.value) < 0)
		.map((r) => ({
			path: r.path,
			type: 'daylist',
			where: r.where,
			value: r.value,
			text: `${r.where}: “${r.value}” is neither a day nor a list in holidays.json${holidays ? '' : ' (there is none)'}.`,
		}));
	return own.concat(missing);
}

/** @typedef {{ path: string, type: string, text: string, kind?: string, detail?: string, where?: string, value?: unknown }} Problem */

function problems(files, presets) {
	/** @type {Problem[]} */
	const invalid = sortedPaths(files)
		.filter((path) => !isText(path) && !parsed(files, path))
		.map((path) => ({ path: path, type: 'json', text: 'is not valid JSON.' }));
	return invalid.concat(
		formatProblems(files),
		coreProblems(files, presets),
		categoryProblems(files),
		placeProblems(files),
		holidayProblems(files),
	);
}

export { problems };
