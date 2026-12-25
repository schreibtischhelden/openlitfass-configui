/* openLitfass config: the loaded instance ("workspace"). The configuration
   files of one instance (JSON), its pages (site/<name>.md and the
   HTML made from it, site/<name>.html), its theme (site/css/theme.css)
   and site/custom-script.js are read from a folder, single files, a ZIP or a git repository
   (assets/repo.js) and kept in localStorage as text, so that every page of
   the config UI can edit them and the whole set can be downloaded again as
   a ZIP. Files that are not changed are written back byte for byte.
   Nothing is sent anywhere. */
import * as CORE from './corecheck.js';
import * as MIGRATIONS from './migrations.js';

const KEY = 'ol-config-workspace';
const ROOT_FILES = ['instance.json', 'categories.json', 'places.json', 'holidays.json'];
const FOLDERS = ['sources/', 'inbox/'];
const PAGES_DIR = 'site/';
// one path segment as markdown-pages.js accepts it in ?page=<name>
const PAGE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
const PAGE_PATH = /^site\/([^/]+)\.md$/i;
const HTML_PATH = /^site\/([^/]+)\.html$/i;
const CUSTOM_SCRIPT = 'site/custom-script.js';
const THEME = MIGRATIONS.THEME;
// also when only site/css/, or the file itself, was picked
const THEME_PATH = /^(?:(?:site\/)?css\/)?theme\.css$/i;
const listeners = [];

/* the text of a page of the instance: site/<name>.md */
function isPage(path) {
	const match = PAGE_PATH.exec(path);
	return !!match && PAGE_NAME.test(match[1]);
}

/* an HTML page in site/, as configui writes it next to site/<name>.md */
function isHtmlPage(path) {
	const match = HTML_PATH.exec(path);
	return !!match && PAGE_NAME.test(match[1]);
}

/* files that are kept as text, not parsed as JSON */
function isText(path) {
	return isPage(path) || isHtmlPage(path) || path === CUSTOM_SCRIPT || path === THEME;
}

/* site/<name>.md -> site/<name>.html */
function htmlPath(page) {
	return `site/${page.slice(PAGES_DIR.length).replace(/\.md$/i, '')}.html`;
}

let state = null;

function read() {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
		if (raw?.files && typeof raw.files === 'object') return raw;
	} catch {}
	return null;
}

/* takes the instance kept in this browser; the entry module calls it once */
function restore() {
	state = read();
}

function persist() {
	try {
		if (state) localStorage.setItem(KEY, JSON.stringify(state));
		else localStorage.removeItem(KEY);
	} catch {
		throw new Error('The browser storage is full or blocked; the instance cannot be kept.');
	}
	listeners.forEach((fn) => fn());
}

function sortedPaths() {
	const rank = (p) => {
		const root = ROOT_FILES.indexOf(p);
		if (root >= 0) return `0${root}`;
		return (p.indexOf('sources/') === 0 ? '1' : p.indexOf('inbox/') === 0 ? '2' : isText(p) ? '3' : '4') + p;
	};
	return Object.keys(state ? state.files : {}).sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
}

function parse(text) {
	try {
		const obj = JSON.parse(String(text).replace(/^﻿/, ''));
		return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
	} catch {
		return null;
	}
}

/* JSON with sorted keys, to compare content regardless of key order */
function canonical(value) {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object') {
		return (
			'{' +
			Object.keys(value)
				.sort()
				.filter((k) => value[k] !== undefined)
				.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
				.join(',') +
			'}'
		);
	}
	return JSON.stringify(value);
}

function format(obj) {
	return `${JSON.stringify(obj, null, 2)}\n`;
}

/* where a file belongs in the instance, or '' if it is not a config file */
function classify(path, text) {
	const rel = path.replace(/\\/g, '/').replace(/^\/+/, '');
	if (ROOT_FILES.indexOf(rel) >= 0) return rel;
	if (/^(sources|inbox)\/[^/]+\.json$/i.test(rel)) return rel.replace(/^(sources|inbox)/i, (m) => m.toLowerCase());
	if (isPage(rel)) return `${PAGES_DIR + rel.slice(PAGES_DIR.length).replace(/\.md$/i, '')}.md`;
	if (isHtmlPage(rel)) return `site/${rel.slice(5).replace(/\.html$/i, '')}.html`;
	if (rel.toLowerCase() === CUSTOM_SCRIPT) return CUSTOM_SCRIPT;
	if (THEME_PATH.test(rel)) return THEME;
	if (rel.indexOf('/') >= 0 || !/\.json$/i.test(rel)) return '';
	const obj = parse(text);
	if (!obj) return '';
	if (typeof obj.type === 'string' && typeof obj.url === 'string') return `sources/${rel}`;
	if (typeof obj.title === 'string' && (obj.date || obj.repeat)) return `inbox/${rel}`;
	return '';
}

/* paths below a common top folder (the instance folder) lose it */
function stripTop(paths) {
	const tops = paths.map((p) => (p.indexOf('/') > 0 ? p.split('/')[0] : ''));
	const top = tops[0];
	if (!top || tops.some((t) => t !== top)) return (p) => p;
	// paths that already have the instance layout keep it
	if (paths.every((p) => /^(sources|inbox)\/[^/]+$/i.test(p) || /^site\/[^/]+$/i.test(p) || THEME_PATH.test(p)))
		return (p) => p;
	return (p) => p.slice(top.length + 1);
}

function readText(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsText(file);
	});
}

/* JSZip is only loaded when a ZIP is read or written */
let zipLoading = null;
function loadZip() {
	if (window.JSZip) return Promise.resolve(window.JSZip);
	if (!zipLoading) {
		zipLoading = new Promise((resolve, reject) => {
			const script = document.createElement('script');
			script.src = 'assets/lib/jszip-3.10.1.min.js';
			script.onload = () => (window.JSZip ? resolve(window.JSZip) : reject(new Error('ZIP support did not load.')));
			script.onerror = () => {
				zipLoading = null;
				reject(new Error('ZIP support did not load.'));
			};
			document.head.appendChild(script);
		});
	}
	return zipLoading;
}

/* entries: [{ path, file }] (path relative to what was picked or dropped)
   or [{ path, read }]; origin: where a replacing import came from */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: existing code, not restructured in #112
async function importEntries(entries, replace, origin) {
	// only the paths first: a picked instance folder also holds data/,
	// public/ and .git/, which are never read
	const candidates = [];
	for (const entry of entries) {
		if (/\.zip$/i.test(entry.path)) {
			const archive = await (await loadZip()).loadAsync(entry.file);
			Object.keys(archive.files)
				.filter((n) => !archive.files[n].dir)
				.forEach((name) => {
					candidates.push({ path: name, read: () => archive.files[name].async('string') });
				});
		} else {
			candidates.push({ path: entry.path, read: entry.read || (() => readText(entry.file)) });
		}
	}
	const strip = stripTop(candidates.map((c) => c.path.replace(/\\/g, '/')));
	const files = replace || !state ? {} : Object.assign({}, state.files);
	const report = { added: [], replaced: [], ignored: [], invalid: [] };
	for (const c of candidates) {
		const rel = strip(c.path.replace(/\\/g, '/'));
		if (/(^|\/)\./.test(rel)) continue;
		const page = isText(rel) || rel.toLowerCase() === CUSTOM_SCRIPT || THEME_PATH.test(rel);
		if (!page && !/\.json$/i.test(rel)) continue;
		const possible =
			page || ROOT_FILES.indexOf(rel) >= 0 || /^(sources|inbox)\/[^/]+$/i.test(rel) || rel.indexOf('/') < 0;
		if (!possible) continue;
		const text = await c.read();
		const target = classify(rel, text);
		if (!target) {
			report.ignored.push(rel);
			continue;
		}
		if (!page && !parse(text)) report.invalid.push(target);
		(files[target] !== undefined ? report.replaced : report.added).push(target);
		files[target] = text;
	}
	if (!report.added.length && !report.replaced.length) return report;
	const from = replace || !state ? origin : state.origin;
	state = { files: files, loaded: new Date().toISOString() };
	if (from) state.origin = from;
	persist();
	return report;
}

function get(path) {
	return state && state.files[path] !== undefined ? parse(state.files[path]) : null;
}

/* stores obj at path unless it has the same content as the file there;
   keys listed in keep (e.g. "status") are taken over from the old file */
function save(path, obj, keep) {
	if (!state) return false;
	const old = state.files[path] !== undefined ? parse(state.files[path]) : null;
	const merged = Object.assign({}, obj);
	(keep || []).forEach((key) => {
		if (old && key in old && !(key in merged)) merged[key] = old[key];
	});
	if (old && canonical(old) === canonical(merged)) return false;
	state.files[path] = format(merged);
	persist();
	return true;
}

/* the file as stored, e.g. a Markdown page; null if there is none */
function text(path) {
	return state && state.files[path] !== undefined ? state.files[path] : null;
}

/* stores text at path unless it is already there */
function saveText(path, value) {
	if (!state || state.files[path] === String(value)) return false;
	state.files[path] = String(value);
	persist();
	return true;
}

function move(from, to) {
	if (!state || state.files[from] === undefined || from === to) return;
	state.files[to] = state.files[from];
	delete state.files[from];
	persist();
}

function remove(path) {
	if (!state || state.files[path] === undefined) return;
	delete state.files[path];
	persist();
}

function clear() {
	state = null;
	persist();
}

/* ---------- cross-file references ---------- */

function categoryNames() {
	const cats = get('categories.json');
	return cats && Array.isArray(cats.categories) ? cats.categories.map((c) => c?.name).filter(Boolean) : null;
}

function placeKeys() {
	const places = get('places.json');
	if (!places || !Array.isArray(places.places)) return null;
	const keys = [];
	places.places.forEach((pl) => {
		if (pl?.id) keys.push(pl.id);
		(pl?.refs || []).forEach((r) => keys.push(r));
	});
	return keys;
}

/* every place in the instance's files that names a category:
   { path, where, value, set(obj, newValue) } */
function categoryRefs(only) {
	const refs = [];
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: existing code, not restructured in #112
	sortedPaths().forEach((path) => {
		if (only && path !== only) return;
		const obj = get(path);
		if (!obj) return;
		if (path.indexOf('sources/') === 0) {
			Object.keys(obj.categoryMap || {}).forEach((from) =>
				refs.push({
					path: path,
					where: `category map “${from}”`,
					value: obj.categoryMap[from],
					set: (o, v) => {
						o.categoryMap[from] = v;
					},
				}),
			);
			(Array.isArray(obj.categoryRules) ? obj.categoryRules : []).forEach((r, i) => {
				if (r && typeof r.category === 'string')
					refs.push({
						path: path,
						where: `category rule “${r.regex}”`,
						value: r.category,
						set: (o, v) => {
							o.categoryRules[i].category = v;
						},
					});
			});
			(Array.isArray(obj.categories) ? obj.categories : []).forEach((name, i) =>
				refs.push({
					path: path,
					where: 'allowed categories',
					value: name,
					set: (o, v) => {
						o.categories[i] = v;
					},
				}),
			);
			const rule = obj.mapping?.category;
			if (rule && typeof rule.default === 'string')
				refs.push({
					path: path,
					where: 'mapping default',
					value: rule.default,
					set: (o, v) => {
						o.mapping.category.default = v;
					},
				});
		} else if (path.indexOf('inbox/') === 0 && typeof obj.category === 'string') {
			refs.push({
				path: path,
				where: 'category',
				value: obj.category,
				set: (o, v) => {
					o.category = v;
				},
			});
		}
	});
	return refs;
}

function placeRefs(only) {
	const refs = [];
	sortedPaths().forEach((path) => {
		if (only && path !== only) return;
		const obj = get(path);
		if (!obj) return;
		if (
			(path.indexOf('sources/') === 0 || path.indexOf('inbox/') === 0) &&
			typeof obj.place === 'string' &&
			obj.place
		) {
			refs.push({
				path: path,
				where: 'place',
				value: obj.place,
				set: (o, v) => {
					o.place = v;
				},
			});
		}
		const rule = obj.mapping?.placeRef;
		if (path.indexOf('sources/') === 0 && rule && typeof rule.default === 'string') {
			refs.push({
				path: path,
				where: 'placeRef default',
				value: rule.default,
				set: (o, v) => {
					o.mapping.placeRef.default = v;
				},
			});
		}
	});
	return refs;
}

/* ---------- day patterns and day lists (holidays.json) ---------- */

/* one day pattern as the core reads it: assets/corecheck.js */
const parseDay = CORE.parseDay;

/* the named lists of a holidays.json object (only array values count) */
function dayLists(obj) {
	const lists = {};
	Object.keys(obj || {}).forEach((name) => {
		if (Array.isArray(obj[name])) lists[name] = obj[name].map(String);
	});
	return lists;
}

/* what the core would reject in holidays.json: names that look like a
   day, values that are no list, unknown entries, lists that include
   themselves */
function dayListProblems(obj) {
	const problems = [];
	const lists = dayLists(obj);
	Object.keys(obj || {}).forEach((name) => {
		if (!Array.isArray(obj[name])) problems.push(`“${name}” is not a list of days.`);
		if (parseDay(name)) problems.push(`The list name “${name}” looks like a day; pick another name.`);
	});
	Object.keys(lists).forEach((name) => {
		lists[name].forEach((entry) => {
			if (!parseDay(entry) && !(entry.trim() in lists))
				problems.push(`“${name}”: “${entry}” is neither a day (YYYY-MM-DD, MM-DD, *-DD, easter±N) nor a list.`);
		});
	});
	const reported = {};
	const walk = (name, path) => {
		if (path.indexOf(name) >= 0) {
			const cycle = path.slice(path.indexOf(name)).concat([name]);
			const key = cycle.slice(0, -1).slice().sort().join('\n');
			if (!reported[key]) {
				reported[key] = true;
				problems.push(`The list “${name}” includes itself (${cycle.join(' → ')}).`);
			}
			return;
		}
		lists[name].forEach((entry) => {
			if (entry.trim() in lists) walk(entry.trim(), path.concat([name]));
		});
	};
	Object.keys(lists).forEach((name) => walk(name, []));
	return problems;
}

function dayListNames() {
	const obj = get('holidays.json');
	return obj ? Object.keys(dayLists(obj)) : null;
}

/* every entry of an inbox file's dates/except that names a day list */
function dayListRefs(only) {
	const refs = [];
	sortedPaths().forEach((path) => {
		if (path.indexOf('inbox/') !== 0 || (only && path !== only)) return;
		const obj = get(path);
		const repeat = obj?.repeat;
		if (!repeat || typeof repeat !== 'object') return;
		['dates', 'except'].forEach((key) => {
			(Array.isArray(repeat[key]) ? repeat[key] : []).forEach((entry, i) => {
				if (typeof entry !== 'string' || parseDay(entry)) return;
				refs.push({
					path: path,
					where: key === 'dates' ? 'additional dates' : 'except',
					value: entry.trim(),
					set: (o, v) => {
						o.repeat[key][i] = v;
					},
				});
			});
		});
	});
	return refs;
}

/* renames value in all refs; returns the changed paths */
function rename(refs, from, to, skip) {
	const changed = {};
	refs
		.filter((r) => r.value === from && r.path !== skip)
		.forEach((r) => {
			if (!changed[r.path]) changed[r.path] = get(r.path);
			r.set(changed[r.path], to);
		});
	Object.keys(changed).forEach((path) => {
		state.files[path] = format(changed[path]);
	});
	if (Object.keys(changed).length) persist();
	return Object.keys(changed);
}

/* ---------- format of the instance (assets/migrations.js) ---------- */

/* what a migration would change, or null if none is due */
function migration() {
	const config = get('instance.json');
	return config ? MIGRATIONS.plan(state.files, config) : null;
}

/* carries out what migration() describes; returns the changed paths */
function migrate() {
	const plan = migration();
	if (!plan) return [];
	const before = state.files;
	const files = Object.assign({}, before, { 'instance.json': format(plan.config) });
	if (plan.theme !== null) files[THEME] = plan.theme;
	state.files = files;
	try {
		persist();
	} catch (e) {
		// all or nothing: no instance with only some of its files migrated
		state.files = before;
		throw e;
	}
	return sortedPaths().filter((path) => files[path] !== before[path]);
}

function formatProblems() {
	const config = get('instance.json');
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
	if (now.state === 'outdated' || !state.files[THEME]) return [];
	const names = MIGRATIONS.outdatedTokens(state.files[THEME], now.version);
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

/* what the core refuses in the files (assets/corecheck.js). An instance
   in another format is left alone: the core reports only the format then,
   and the migration may still change the files. presets: the presets of
   the core by name, if known. */
function coreProblems(presets) {
	const config = get('instance.json');
	if (config && MIGRATIONS.status(config).state !== 'current') return [];
	const holidays = get('holidays.json');
	const ctx = {
		presets: presets || undefined,
		lists: holidays ? dayLists(holidays) : null,
		listsBroken: state.files['holidays.json'] !== undefined && (!holidays || dayListProblems(holidays).length > 0),
	};
	const problems = [];
	sortedPaths().forEach((path) => {
		const kind = CORE.kindOf(path);
		const obj = kind ? get(path) : null;
		if (!obj) return;
		// day lists that do not exist are reported with the other references
		const fileCtx = kind === 'inbox' ? {} : ctx;
		CORE.file(path, obj, fileCtx).forEach((text) =>
			problems.push({ path: path, text: `${CORE.effect(kind)}: ${text}.` }),
		);
	});
	return problems;
}

/* problems across files, for the start page; opts.presets: see
   coreProblems */
function check(opts) {
	const problems = [];
	if (!state) return problems;
	sortedPaths().forEach((path) => {
		if (!isText(path) && !get(path)) problems.push({ path: path, text: 'is not valid JSON.' });
	});
	problems.push(...formatProblems());
	problems.push(...coreProblems(opts?.presets));
	const cats = categoryNames();
	if (cats) {
		categoryRefs().forEach((r) => {
			if (cats.indexOf(r.value) < 0)
				problems.push({
					path: r.path,
					text: `${r.where}: “${r.value}” is not a category in categories.json (shown with the fallback icon).`,
				});
		});
	} else if (categoryRefs().length) {
		problems.push({
			path: 'categories.json',
			text: 'is missing; the categories of sources and inbox events cannot be checked.',
		});
	}
	const places = placeKeys();
	if (places) {
		placeRefs().forEach((r) => {
			if (places.indexOf(r.value) < 0)
				problems.push({ path: r.path, text: `${r.where}: “${r.value}” is not an id or ref in places.json.` });
		});
	}
	const holidays = get('holidays.json');
	if (holidays) dayListProblems(holidays).forEach((text) => problems.push({ path: 'holidays.json', text: text }));
	const lists = dayListNames() || [];
	dayListRefs().forEach((r) => {
		if (lists.indexOf(r.value) < 0)
			problems.push({
				path: r.path,
				text:
					r.where +
					': “' +
					r.value +
					'” is neither a day nor a list in holidays.json' +
					(holidays ? '' : ' (there is none)') +
					'.',
			});
	});
	return problems;
}

function instanceName() {
	const inst = get('instance.json');
	return inst && typeof inst.name === 'string' && inst.name ? inst.name : 'instance';
}

async function zip() {
	const JSZip = await loadZip();
	const archive = new JSZip();
	sortedPaths().forEach((path) => archive.file(path, state.files[path]));
	return archive.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

const active = () => !!state;
const list = (folder) => sortedPaths().filter((p) => p.indexOf(folder) === 0);
const has = (path) => !!state && state.files[path] !== undefined;
const pageName = (name) => PAGE_NAME.test(String(name));
const pages = () => sortedPaths().filter(isPage);
const renameCategory = (from, to, skip) => rename(categoryRefs(), from, to, skip);
const renamePlace = (from, to, skip) => rename(placeRefs(), from, to, skip);
const renameDayList = (from, to, skip) => rename(dayListRefs(), from, to, skip);
const loadedAt = () => (state ? state.loaded : null);
const origin = () => state?.origin || null;
const onChange = (fn) => listeners.push(fn);

export {
	active,
	CUSTOM_SCRIPT,
	categoryNames,
	categoryRefs,
	check,
	clear,
	dayListNames,
	dayListProblems,
	dayListRefs,
	dayLists,
	FOLDERS,
	get,
	has,
	htmlPath,
	importEntries,
	instanceName,
	isHtmlPage,
	isPage,
	list,
	loadedAt,
	migrate,
	migration,
	move,
	onChange,
	origin,
	PAGES_DIR,
	pageName,
	pages,
	parseDay,
	placeKeys,
	placeRefs,
	remove,
	restore,
	renameCategory,
	renameDayList,
	renamePlace,
	save,
	saveText,
	sortedPaths as paths,
	THEME,
	text,
	zip,
};
