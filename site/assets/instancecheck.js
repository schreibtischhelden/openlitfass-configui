/* openLitfass config: the problems of a loaded instance, for the start
   page: files that are no JSON, the format version, what the core refuses
   (assets/corecheck.js) and references across files. files: { path: text }.
   Pure functions, no DOM. */
import * as CORE from './corecheck.js';
import { dayListProblems, dayLists } from './daylists.js';
import { isText, parsed, sortedPaths, THEME } from './instancefiles.js';
import * as MIGRATIONS from './migrations.js';
import * as REFS from './references.js';

function formatProblems(files) {
	const config = parsed(files, 'instance.json');
	if (!config) return [];
	const now = MIGRATIONS.status(config);
	if (now.state === 'invalid')
		return [
			{
				path: 'instance.json',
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

/* what the core refuses in the files. An instance in another format is left
   alone: the core reports only the format then, and the migration may still
   change the files. presets: the presets of the core by name, if known. */
function coreProblems(files, presets) {
	const config = parsed(files, 'instance.json');
	if (config && MIGRATIONS.status(config).state !== 'current') return [];
	const holidays = parsed(files, 'holidays.json');
	const ctx = {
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
		const fileCtx = kind === 'inbox' ? {} : ctx;
		CORE.file(path, obj, fileCtx).forEach((text) =>
			problems.push({ path: path, text: `${CORE.effect(kind)}: ${text}.` }),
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
				text: `${r.where}: “${r.value}” is not a category in categories.json (shown with the fallback icon).`,
			}));
	return refs.length
		? [{ path: 'categories.json', text: 'is missing; the categories of sources and inbox events cannot be checked.' }]
		: [];
}

function placeProblems(files) {
	const places = REFS.placeKeys(files);
	if (!places) return [];
	return REFS.placeRefs(files)
		.filter((r) => places.indexOf(r.value) < 0)
		.map((r) => ({ path: r.path, text: `${r.where}: “${r.value}” is not an id or ref in places.json.` }));
}

/* the mistakes of holidays.json and the names that are no list of it */
function holidayProblems(files) {
	const holidays = parsed(files, 'holidays.json');
	const own = holidays ? dayListProblems(holidays).map((text) => ({ path: 'holidays.json', text: text })) : [];
	const lists = REFS.dayListNames(files) || [];
	const missing = REFS.dayListRefs(files)
		.filter((r) => lists.indexOf(r.value) < 0)
		.map((r) => ({
			path: r.path,
			text: `${r.where}: “${r.value}” is neither a day nor a list in holidays.json${holidays ? '' : ' (there is none)'}.`,
		}));
	return own.concat(missing);
}

function problems(files, presets) {
	const invalid = sortedPaths(files)
		.filter((path) => !isText(path) && !parsed(files, path))
		.map((path) => ({ path: path, text: 'is not valid JSON.' }));
	return invalid.concat(
		formatProblems(files),
		coreProblems(files, presets),
		categoryProblems(files),
		placeProblems(files),
		holidayProblems(files),
	);
}

export { problems };
