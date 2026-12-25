/* openLitfass config: the loaded instance ("workspace"). The configuration
   files of one instance (JSON), its pages (site/<name>.md and the
   HTML made from it, site/<name>.html), its theme (site/css/theme.css)
   and site/custom-script.js are read from a folder, single files, a ZIP or a git repository
   (assets/repo.js) and kept in localStorage as text, so that every page of
   the config UI can edit them and the whole set can be downloaded again as
   a ZIP. Files that are not changed are written back byte for byte.
   Nothing is sent anywhere.

   This module holds that state. What it knows about the files comes from
   instancefiles.js (paths), references.js (names across files),
   daylists.js (holidays.json), instanceschema.js (the schema of their
   format) and instancecheck.js (problems). */
import { dayListProblems, dayLists } from './daylists.js';
import { parseDay } from './days.js';
import * as CHECK from './instancecheck.js';
import {
	CUSTOM_SCRIPT,
	classify,
	FOLDERS,
	htmlPath,
	isHtmlPage,
	isPage,
	isText,
	PAGES_DIR,
	pageName,
	parse,
	parsed,
	ROOT_FILES,
	sortedPaths,
	stripTop,
	THEME,
	THEME_PATH,
} from './instancefiles.js';
import { schemaOf } from './instanceschema.js';
import * as MIGRATIONS from './migrations.js';
import * as ORIG from './originals.js';
import * as REFS from './references.js';
import { CURRENT, coreOf, load } from './schema/versions.js';

const KEY = 'ol-config-workspace';
const listeners = [];

let state = null;

function read() {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
		if (raw?.files && typeof raw.files === 'object') return raw;
	} catch {}
	return null;
}

/* reads the instance kept in this browser; called once by main.js, so that
   importing the module does nothing */
function restore() {
	state = read();
	fetchSchema();
}

const notify = () => listeners.forEach((fn) => fn());

function persist() {
	try {
		if (state) localStorage.setItem(KEY, JSON.stringify(state));
		else localStorage.removeItem(KEY);
	} catch {
		throw new Error('The browser storage is full or blocked; the instance cannot be kept.');
	}
	fetchSchema();
	notify();
}

const current = () => (state ? state.files : {});
const paths = () => sortedPaths(current());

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
   or [{ path, read }]. Returns the files the instance would have with them
   and a report. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: existing code, not restructured in #112
async function readEntries(entries, replace) {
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
	const originals = replace || !state ? {} : Object.assign({}, state.originals);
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
		// a file that is loaded again is as loaded
		delete originals[target];
	}
	return { files: files, originals: originals, report: report };
}

/* whether the user already chose to keep the format of these files */
const keptBefore = (files, replace) =>
	!replace && formatKept() && files['instance.json'] === state.files['instance.json'];

/* Loads entries (see readEntries); origin: where a replacing import came
   from. choose is asked about an instance in an older format before anything
   is changed: it gets what the update changes and returns 'update', 'keep' or
   null for loading nothing. The report then has `cancelled`, or `updated`:
   the paths the update changed. */
async function importEntries(entries, replace, origin, choose) {
	const { files, originals, report } = await readEntries(entries, replace);
	if (!report.added.length && !report.replaced.length) return report;
	const kept = keptBefore(files, replace);
	const due = choose && !kept ? planOf(files) : null;
	const choice = due ? await choose(due) : null;
	if (due && !choice) return Object.assign(report, { cancelled: true });
	const from = replace || !state ? origin : state.origin;
	state = { files: files, originals: originals, loaded: new Date().toISOString() };
	if (from) state.origin = from;
	if (kept || choice === 'keep') state.kept = true;
	persist();
	if (choice === 'update') report.updated = migrate();
	await schemaReady();
	return report;
}

function get(path) {
	return parsed(current(), path);
}

/* writes one file, keeping what was loaded */
function write(path, value) {
	ORIG.remember(state, path);
	state.files[path] = value;
	ORIG.settle(state, path);
}

/* stores obj at path unless it has the same content as the file there;
   keys listed in keep (e.g. "status") are taken over from the old file */
function save(path, obj, keep) {
	if (!state) return false;
	const old = get(path);
	const merged = Object.assign({}, obj);
	(keep || []).forEach((key) => {
		if (old && key in old && !(key in merged)) merged[key] = old[key];
	});
	if (old && canonical(old) === canonical(merged)) return false;
	// back to what was loaded: its own text again, byte for byte
	const loaded = state.originals?.[path];
	const same = loaded?.path === path && canonical(parse(loaded.text)) === canonical(merged);
	write(path, same ? loaded.text : format(merged));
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
	write(path, String(value));
	persist();
	return true;
}

function move(from, to) {
	if (!state || state.files[from] === undefined || from === to) return;
	ORIG.carry(state, from, to);
	state.files[to] = state.files[from];
	delete state.files[from];
	ORIG.settle(state, to);
	persist();
}

function remove(path) {
	if (!state || state.files[path] === undefined) return;
	delete state.files[path];
	ORIG.drop(state, path);
	persist();
}

/* removes the files and returns what brings them back; that returns the
   files which could not come back, because one of their name exists again */
function removeWithUndo(removed) {
	if (!state) return () => [];
	const saved = ORIG.snapshot(state, removed);
	removed.forEach((path) => {
		delete state.files[path];
		ORIG.drop(state, path);
	});
	persist();
	return () => restoreFiles(saved);
}

function restoreFiles(saved) {
	if (!state) return saved.map((file) => file.path);
	const taken = saved.filter((file) => has(file.path)).map((file) => file.path);
	ORIG.restore(
		state,
		saved.filter((file) => !taken.includes(file.path)),
	);
	persist();
	return taken;
}

/* takes a changed file back to how it was loaded; returns its path then and
   what brings the changes back */
function discard(path) {
	if (!state || !ORIG.canDiscard(state, path)) return null;
	const loaded = state.originals[path].path;
	const saved = ORIG.snapshot(state, loaded === path ? [path] : [path, loaded]);
	ORIG.revert(state, path);
	persist();
	return {
		path: loaded,
		undo: () => {
			ORIG.restore(state, saved);
			persist();
		},
	};
}

const changed = (path) => ORIG.isChanged(state, path);
const canDiscard = (path) => ORIG.canDiscard(state, path);

function clear() {
	state = null;
	persist();
}

/* ---------- cross-file references (assets/references.js) ---------- */

const categoryNames = () => REFS.categoryNames(current());
const placeKeys = () => REFS.placeKeys(current());
const dayListNames = () => REFS.dayListNames(current());
const categoryRefs = (only) => REFS.categoryRefs(current(), only);
const placeRefs = (only) => REFS.placeRefs(current(), only);
const dayListRefs = (only) => REFS.dayListRefs(current(), only);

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
		write(path, format(changed[path]));
	});
	if (Object.keys(changed).length) persist();
	return Object.keys(changed);
}

/* ---------- format of the instance (assets/migrations.js) ---------- */

function planOf(files) {
	const config = parsed(files, 'instance.json');
	return config ? MIGRATIONS.plan(files, config) : null;
}

/* what a migration would change, or null if none is due */
const migration = () => planOf(current());

/* carries out what migration() describes; returns the changed paths */
function migrate() {
	const plan = migration();
	if (!plan) return [];
	const before = state.files;
	const originals = Object.assign({}, state.originals);
	const files = Object.assign({}, before, { 'instance.json': format(plan.config) });
	if (plan.theme !== null) files[THEME] = plan.theme;
	Object.keys(files)
		.filter((path) => files[path] !== before[path])
		.forEach((path) => ORIG.remember(state, path));
	const kept = state.kept;
	state.files = files;
	delete state.kept;
	try {
		persist();
	} catch (e) {
		// all or nothing: no instance with only some of its files migrated
		state.files = before;
		state.originals = originals;
		if (kept) state.kept = true;
		throw e;
	}
	return paths().filter((path) => files[path] !== before[path]);
}

/* the user keeps the older format: the start page then only offers the
   update. The choice goes with the loaded files; another instance.json
   drops it. */
function keepFormat() {
	if (!state) return;
	state.kept = true;
	persist();
}

const formatKept = () => !!state?.kept;

/* the schema the forms and the check use, { id, label } */
const schema = () => schemaOf(current());

/* whether that is the schema of an older format */
const isOlder = () => schema().id !== CURRENT;

/* its generated part for the field check of corecheck.js, undefined until it
   is loaded */
const schemaCore = () => coreOf(schema().id);

/* resolves when the schema is loaded; if that fails, the fields stay
   unchecked and schemaCore() has none */
const schemaReady = () =>
	load(schema().id).then(
		() => {},
		() => {},
	);

/* the schema of an older format is loaded on demand; who listens learns of
   it, because the check can then say more */
function fetchSchema() {
	if (schemaCore()) return;
	schemaReady().then(() => {
		if (schemaCore()) notify();
	});
}

/* a copy of the loaded files, for the start page to word their problems */
const files = () => Object.assign({}, current());

/* problems across files, for the start page; opts.presets: the presets of
   the core by name, if known */
function check(opts) {
	return state ? CHECK.problems(state.files, opts?.presets) : [];
}

function instanceName() {
	const inst = get('instance.json');
	return inst && typeof inst.name === 'string' && inst.name ? inst.name : 'instance';
}

async function zip() {
	const JSZip = await loadZip();
	const archive = new JSZip();
	paths().forEach((path) => archive.file(path, state.files[path]));
	return archive.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

const active = () => !!state;
const list = (folder) => paths().filter((p) => p.indexOf(folder) === 0);
const has = (path) => !!state && state.files[path] !== undefined;
const pages = () => paths().filter(isPage);
const renameCategory = (from, to, skip) => rename(categoryRefs(), from, to, skip);
const renamePlace = (from, to, skip) => rename(placeRefs(), from, to, skip);
const renameDayList = (from, to, skip) => rename(dayListRefs(), from, to, skip);
const loadedAt = () => (state ? state.loaded : null);
const origin = () => state?.origin || null;
const onChange = (fn) => listeners.push(fn);

export {
	active,
	CUSTOM_SCRIPT,
	canDiscard,
	categoryNames,
	categoryRefs,
	changed,
	check,
	clear,
	dayListNames,
	dayListProblems,
	dayListRefs,
	dayLists,
	discard,
	FOLDERS,
	files,
	formatKept,
	get,
	has,
	htmlPath,
	importEntries,
	instanceName,
	isHtmlPage,
	isOlder,
	isPage,
	keepFormat,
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
	paths,
	placeKeys,
	placeRefs,
	remove,
	removeWithUndo,
	renameCategory,
	renameDayList,
	renamePlace,
	restore,
	save,
	saveText,
	schema,
	schemaCore,
	schemaReady,
	THEME,
	text,
	zip,
};
