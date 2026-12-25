/* openLitfass config: what the core refuses in the files of an instance.
   The core reads them strictly: a field it does not know, a value of the
   wrong type or outside its range stops it (instance.json), fails the fetch
   run (categories.json) or the site build (places.json), or makes it skip
   the file (sources/, inbox/). The functions here find these mistakes
   before the files reach an instance. Unknown fields are reported, never
   removed.

   The field names and types come from the core's structs
   (assets/schema/core/), the rules for values from its loaders; the parity
   tests (tests/corecheck) hold both to the core. Pure functions, no DOM. */

import { parseDay, validDate } from './days.js';
import { HoursError, parseHours } from './openinghours.js';
import { CURRENT_SCHEMA } from './schema/versions.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const str = (v) => (typeof v === 'string' ? v : '');
const arr = (v) => (Array.isArray(v) ? v : []);
const has = (obj, key) => Object.hasOwn(obj, key);
const q = (s) => `“${s}”`;

/* ---------- field names and types (strictjson, encoding/json) ---------- */

const TYPE_NAMES = {
	s: 'a text',
	b: 'true or false',
	i: 'a whole number',
	u: 'a whole number that is not negative',
	f: 'a number',
};

/* the field a JSON key decodes into: the exact name or, as in
   encoding/json, the same name in another case */
function fieldOf(fields, key) {
	if (has(fields, key)) return key;
	const lower = key.toLowerCase();
	return Object.keys(fields).find((name) => name.toLowerCase() === lower) || null;
}

function distance(a, b) {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++)
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return row[b.length];
}

/* the known name a mistyped one most likely stands for, or '' */
function nearest(key, names) {
	const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const want = plain(key);
	const same = names.find((name) => plain(name) === want);
	if (same) return same;
	let best = '';
	let bestDistance = Math.min(3, Math.ceil(want.length / 3) + 1);
	names.forEach((name) => {
		const d = distance(want, plain(name));
		if (d < bestDistance) {
			best = name;
			bestDistance = d;
		}
	});
	return best;
}

const join = (path, key) => (path ? `${path}.${key}` : key);

/* what a plain type of the schema accepts */
const TYPE_CHECKS = {
	s: isString,
	b: (v) => typeof v === 'boolean',
	i: (v) => Number.isInteger(v),
	u: (v) => Number.isInteger(v) && v >= 0,
	f: (v) => typeof v === 'number',
};
const note = (out, path, text) => out.push({ path, text });

/* a { c: fields } or { o: fields } node; o takes objects only, c is a type
   that decodes itself and also takes a short form, e.g. a text */
function walkFields(node, value, path, out) {
	if (!isObject(value)) {
		if (node.o) note(out, path, `${q(path)} must be an object`);
		return;
	}
	const fields = node.o || node.c;
	Object.keys(value).forEach((key) => {
		const name = fieldOf(fields, key);
		if (name) {
			walk(fields[name], value[key], join(path, key), out);
			return;
		}
		const near = nearest(key, Object.keys(fields));
		note(out, join(path, key), `unknown field ${q(join(path, key))}${near ? ` (did you mean ${q(near)}?)` : ''}`);
	});
}

function walk(node, value, path, out) {
	if (value === null || value === undefined || node === '*') return;
	if (typeof node === 'string') {
		if (!TYPE_CHECKS[node](value)) note(out, path, `${q(path)} must be ${TYPE_NAMES[node]}`);
	} else if (node.l) {
		if (!Array.isArray(value)) note(out, path, `${q(path)} must be a list`);
		else value.forEach((v, i) => walk(node.l, v, `${path}[${i}]`, out));
	} else if (node.m) {
		if (!isObject(value)) note(out, path, `${q(path)} must be an object`);
		else Object.keys(value).forEach((key) => walk(node.m, value[key], join(path, key), out));
	} else {
		walkFields(node, value, path, out);
	}
}

/* the fields of obj, a file of the given kind, that the core does not
   know or cannot decode, each with its JSON path. What the day lists of
   holidays.json say is checked by assets/daylists.js. schema: the
   generated part of the version of the format to check against (load() of
   assets/schema/versions.js) */
function fieldIssues(kind, obj, schema = CURRENT_SCHEMA) {
	const out = [];
	if (has(EFFECTS, kind) && isObject(obj)) walk(schema[kind], obj, '', out);
	return out;
}

/* the same as texts */
const fieldProblems = (kind, obj, schema) => fieldIssues(kind, obj, schema).map(({ text }) => text);

/* ---------- shared value checks ---------- */

/* an http(s) address with a host and without user information
   (textclean.SafeURL) */
function safeURL(raw) {
	const s = String(raw).trim();
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what the check refuses
	if (!s || /[\s\u0000-\u001f\u007f-\u009f]/.test(s)) return false;
	const m = /^https?:\/\/([^/?#]*)/i.exec(s);
	if (!m?.[1] || m[1].indexOf('@') >= 0) return false;
	try {
		return !!new URL(s).hostname;
	} catch {
		return false;
	}
}

function validTimeZone(name) {
	if (!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(name)) return false;
	try {
		new Intl.DateTimeFormat('en', { timeZone: name });
		return true;
	} catch {
		return false;
	}
}

/* ---------- instance.json (instance.Load, settings.Resolve) ---------- */

const LANGUAGES = ['de', 'en'];
const DEFAULT_LANGUAGE = 'en';
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;
const YEAR_MINUTES = 365 * 24 * 60;
const DAY_SECONDS = 24 * 60 * 60;
/* zeroUnset: the core reads 0 as "not set" */
const INT_RANGES = [
	{ key: 'fetchIntervalMinutes', min: 0, max: YEAR_MINUTES },
	{ key: 'fetchTimeoutMinutes', min: 1, max: YEAR_MINUTES, zeroUnset: true },
	{ key: 'maxEventsPerSource', min: 1, max: 1000000, zeroUnset: true },
	{ key: 'httpCacheMaxMB', min: 1, max: 1048576, zeroUnset: true },
	{ key: 'maxConnections', min: 1, max: 1000000, zeroUnset: true },
	{ key: 'maxConnectionsPerClient', min: 0, max: 1000000 },
	{ key: 'headerTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'bodyTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'idleTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'stallTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'crowdedStallTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'minRateGraceSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'minRateBytesPerSecond', min: 1, max: 1073741824 },
	{ key: 'maxHeaderBytes', min: 1024, max: 16777216 },
	{ key: 'shutdownDelaySeconds', min: 0, max: 60 },
];
const CHOICES = {
	logClientIp: ['full', 'truncated', 'off'],
	logFormat: ['text', 'json'],
	logLevel: ['debug', 'info', 'warn', 'error'],
};

/* schemaVersion is not looked at here: assets/migrations.js knows the
   formats */
function instanceProblems(obj) {
	const p = [];
	if (!str(obj.name).trim()) p.push('“name” is missing');
	const zone = str(obj.timezone);
	if (zone && !validTimeZone(zone)) p.push(`unknown time zone ${q(zone)}`);
	const language = str(obj.language);
	const tagged = LANGUAGE_TAG.test(language.trim());
	if (language && !tagged) p.push('“language” must be a language tag such as en, de or de-AT');
	if (Array.isArray(obj.languages)) {
		const seen = [];
		obj.languages.filter(isString).forEach((entry) => {
			const code = entry.trim().toLowerCase();
			if (LANGUAGES.indexOf(code) < 0)
				p.push(`“languages”: there are no interface texts for ${q(entry)}, only for ${LANGUAGES.join(', ')}`);
			else if (seen.indexOf(code) >= 0) p.push(`“languages” lists ${q(code)} twice`);
			else seen.push(code);
		});
		const base = (tagged ? language.trim() : DEFAULT_LANGUAGE).split('-')[0].toLowerCase();
		if (seen.indexOf(base) >= 0) p.push(`“languages” repeats ${q(base)}, which is already the language of the site`);
	}
	INT_RANGES.forEach((r) => {
		const v = obj[r.key];
		if (!Number.isInteger(v) || (r.zeroUnset && v === 0)) return;
		if (v < r.min || v > r.max) p.push(`${q(r.key)} must be a whole number from ${r.min} to ${r.max}`);
	});
	Object.keys(CHOICES).forEach((key) => {
		const v = str(obj[key]);
		if (v && CHOICES[key].indexOf(v.trim().toLowerCase()) < 0)
			p.push(`${q(key)} must be one of ${CHOICES[key].join(', ')}`);
	});
	return p;
}

/* ---------- categories.json (categories.Load) ---------- */

function categoriesProblems(obj) {
	const p = [];
	const fallback = str(obj.fallback);
	if (!fallback) p.push('“fallback” is missing');
	const list = arr(obj.categories).filter(isObject);
	if (!list.length) {
		p.push('“categories” is empty');
		return p;
	}
	const names = new Set();
	const groups = new Map();
	list.forEach((c, i) => {
		const name = str(c.name);
		if (!name) {
			p.push(`category ${i + 1} has no name`);
			return;
		}
		if (!arr(c.icon).length) p.push(`category ${q(name)} has no icon`);
		if (names.has(name)) p.push(`category ${q(name)} is listed twice`);
		names.add(name);
		if (str(c.group)) groups.set(name, c.group);
	});
	if (fallback && !names.has(fallback)) p.push(`the fallback ${q(fallback)} is not one of the categories`);
	groups.forEach((group, member) => {
		if (!names.has(group) || group === member)
			p.push(`category ${q(member)}: the group ${q(group)} is not another category`);
		else if (groups.has(group))
			p.push(`category ${q(member)}: the group ${q(group)} is itself in a group (only one level)`);
	});
	return p;
}

/* ---------- places.json (places.Load, site.writePlaces) ---------- */

const PLACE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const ORIGIN_FIELDS = ['address', 'description', 'hours', 'openingHours', 'season', 'url'];
const MAX_ORIGIN_NAME = 100;

function isoDate(date) {
	const two = (n) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function originProblems(place) {
	const p = [];
	const origin = isObject(place.origin) ? place.origin : {};
	// one day of slack, as in the core
	const today = new Date();
	const limit = isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
	Object.keys(origin)
		.sort()
		.forEach((key) => {
			const o = isObject(origin[key]) ? origin[key] : {};
			const where = `origin ${q(key)}: `;
			if (ORIGIN_FIELDS.indexOf(key) < 0)
				p.push(`${where}not a detail that can have a source (${ORIGIN_FIELDS.join(', ')})`);
			else if (!str(place[key]).trim()) p.push(`${where}the place has no ${key}`);
			else if (!str(o.name).trim()) p.push(`${where}the name is missing`);
			else if (Array.from(o.name).length > MAX_ORIGIN_NAME)
				p.push(`${where}the name is longer than ${MAX_ORIGIN_NAME} characters`);
			else if (str(o.url) && !safeURL(o.url)) p.push(`${where}the url must be an absolute http or https URL`);
			else if (str(o.checked) && !validDate(o.checked)) p.push(`${where}“checked” must be a date YYYY-MM-DD`);
			else if (str(o.checked) > limit) p.push(`${where}“checked” is in the future`);
		});
	return p;
}

/* what is wrong with the id of place number i + 1, '' if nothing; ids: the
   ids of the places before it */
function idProblem(id, name, i, ids) {
	if (!PLACE_ID.test(id))
		return `place ${i + 1}${name ? ` (${name})` : ''}: the id ${q(id)} must be lower-case letters, digits and hyphens`;
	return ids.has(id) ? `the place id ${q(id)} is used twice` : '';
}

/* the opening hours of a place; hasHolidays: “publicHolidays” names a list */
function hoursProblem(hours, hasHolidays) {
	if (!hours.trim()) return '';
	try {
		if (parseHours(hours).ph && !hasHolidays)
			return 'the hours name public holidays (PH), but “publicHolidays” names no day list';
	} catch (e) {
		if (!(e instanceof HoursError)) throw e;
		return `hours: ${e.message}`;
	}
	return '';
}

/* what is wrong with one place apart from its id */
function placeProblems(place, types, hasHolidays) {
	const p = [];
	const who = `place ${q(str(place.id))}`;
	if (!str(place.name).trim()) p.push(`${who} has no name`);
	if (str(place.url) && !safeURL(place.url))
		p.push(`${who}: the url must be a plain http(s) address without user information`);
	if (!types.has(str(place.type))) p.push(`${who}: the type ${q(str(place.type))} is not one of the place types`);
	originProblems(place).forEach((text) => p.push(`${who}: ${text}`));
	const hours = hoursProblem(str(place.hours), hasHolidays);
	if (hours) p.push(`${who}: ${hours}`);
	return p;
}

/* a ref must lead to exactly one place */
function refProblems(places, ids) {
	const p = [];
	const refs = new Map();
	places.forEach((place) => {
		const id = str(place.id);
		arr(place.refs)
			.filter(isString)
			.forEach((ref) => {
				if (ref.trim() !== ref || ref === '')
					p.push(`place ${q(id)}: the ref ${q(ref)} must not be empty or start or end with spaces`);
				else if (ids.has(ref)) p.push(`place ${q(id)}: the ref ${q(ref)} is the id of a place`);
				else if (refs.has(ref)) p.push(`the ref ${q(ref)} is used by ${q(refs.get(ref))} and ${q(id)}`);
				refs.set(ref, id);
			});
	});
	return p;
}

/* ctx.lists: the day lists of holidays.json ({ name: [entries] }), null
   if the instance has none; ctx.listsBroken: the core cannot read
   holidays.json. Without ctx.lists set, publicHolidays is not followed. */
function holidayListProblem(name, ctx) {
	if (!name || !ctx || ctx.lists === undefined) return '';
	if (ctx.listsBroken)
		return '“publicHolidays”: holidays.json has mistakes of its own, so the public holidays cannot be read';
	if (ctx.lists && has(ctx.lists, name)) return '';
	return `“publicHolidays” names ${q(name)}, which is not a day list in holidays.json`;
}

function placesProblems(obj, ctx) {
	const p = [];
	const types = new Set();
	arr(obj.types).forEach((t, i) => {
		if (!isObject(t) || !str(t.name) || !arr(t.icon).length) p.push(`place type ${i + 1} needs a name and an icon`);
		else types.add(t.name);
	});
	const publicHolidays = str(obj.publicHolidays);
	const places = arr(obj.places).map((place) => (isObject(place) ? place : {}));
	const ids = new Set();
	places.forEach((place, i) => {
		const id = str(place.id);
		const problem = idProblem(id, str(place.name), i, ids);
		if (problem) p.push(problem);
		ids.add(id);
		p.push(...placeProblems(place, types, !!publicHolidays));
	});
	p.push(...refProblems(places, ids));
	const list = holidayListProblem(publicHolidays, ctx);
	if (list) p.push(list);
	return p;
}

/* ---------- sources/*.json (config.ParseSource, sources.All) ---------- */

const SOURCE_TYPES = ['rss', 'json', 'html', 'ical', 'wcs', 'openlitfass'];
const AUTH_ENV = /^OL_AUTH_[A-Z0-9_]+$/;

function httpsURL(raw) {
	if (!/^https:\/\/[^/?#]/i.test(raw)) return false;
	try {
		return !!new URL(raw).hostname;
	} catch {
		return false;
	}
}

/* the parameters of a preset with their defaults, and what is wrong with
   the ones the file gives */
function presetValues(name, preset, params, p) {
	const given = isObject(params) ? params : {};
	const declared = isObject(preset.params) ? preset.params : {};
	Object.keys(given).forEach((key) => {
		if (!has(declared, key)) p.push(`the preset ${q(name)} has no parameter ${q(key)}`);
	});
	const values = {};
	const missing = [];
	Object.keys(declared).forEach((key) => {
		const value = str(given[key]).trim() || str(declared[key].default);
		if (!value && declared[key].required) missing.push(key);
		values[key] = value;
	});
	if (missing.length)
		p.push(`the preset ${q(name)} needs the parameter${missing.length === 1 ? ' ' : 's '}${missing.sort().join(', ')}`);
	return values;
}

/* what the preset of a source provides: { base, complete }; complete is
   false if the preset is not known, so that the file may lack what it
   would provide. presets: see sourceProblems. */
function presetBase(obj, presets, p) {
	const name = str(obj.preset);
	if (!name) return { base: {}, complete: true };
	const preset = presets && has(presets, name) ? presets[name] : null;
	if (/[/\\.]/.test(name) || (presets && !preset)) {
		p.push(`unknown preset ${q(name)}`);
		return { base: {}, complete: false };
	}
	if (!preset) return { base: {}, complete: false };
	const values = presetValues(name, preset, obj.params, p);
	const fill = (text) => Object.keys(values).reduce((s, key) => s.split(`{${key}}`).join(values[key]), str(text));
	const source = isObject(preset.source) ? preset.source : {};
	const base = { type: fill(source.type), url: fill(source.url), authEnv: fill(source.authEnv), area: source.area };
	return { base: base, complete: true };
}

/* what is wrong with the area of a source, '' if nothing */
function areaProblem(area) {
	if (!isObject(area)) return '';
	const num = (v) => (typeof v === 'number' ? v : 0);
	if (num(area.lat) < -90 || num(area.lat) > 90) return 'area: “lat” must be between -90 and 90';
	if (num(area.lng) < -180 || num(area.lng) > 180) return 'area: “lng” must be between -180 and 180';
	return num(area.radiusKm) > 0 ? '' : 'area: “radiusKm” must be greater than 0';
}

/* what is wrong with the credentials of a source, '' if nothing */
function authProblem(authEnv, url, complete) {
	if (!authEnv) return '';
	if (!AUTH_ENV.test(authEnv)) return '“authEnv” must start with OL_AUTH_ followed by A-Z, 0-9 or _';
	return complete && !httpsURL(url)
		? '“authEnv”: credentials are only sent over https, so “url” must start with https://'
		: '';
}

/* ctx.presets: the presets of the core ({ name: preset }), or not set if
   they are not known; then what a preset provides is not checked. */
function sourceProblems(obj, ctx) {
	const p = [];
	const { base, complete } = presetBase(obj, ctx?.presets, p);
	// the file is decoded on top of the preset: null leaves its value
	const pick = (key) => (obj[key] === null || obj[key] === undefined ? base[key] : obj[key]);
	const area = areaProblem(pick('area'));
	if (area) p.push(area);
	const auth = authProblem(str(pick('authEnv')), str(pick('url')), complete);
	if (auth) p.push(auth);
	const type = str(pick('type'));
	if (complete && SOURCE_TYPES.indexOf(type) < 0) p.push(type ? `unknown type ${q(type)}` : '“type” is missing');
	return p;
}

/* ---------- inbox/*.json (sources.parseInboxFile) ---------- */

const INBOX_WEEKDAYS = [
	'so',
	'su',
	'sun',
	'mo',
	'mon',
	'di',
	'tu',
	'tue',
	'mi',
	'we',
	'wed',
	'do',
	'th',
	'thu',
	'fr',
	'fri',
	'sa',
	'sat',
];

/* entries of "dates" and "except" that are neither a day nor a day list */
function dayEntryProblems(repeat, lists) {
	const p = [];
	['dates', 'except'].forEach((key) =>
		arr(repeat[key])
			.filter(isString)
			.forEach((entry) => {
				if (!has(lists, entry.trim()) && !parseDay(entry))
					p.push(`repeat: “${key}”: ${q(entry)} is neither a day nor a day list in holidays.json`);
			}),
	);
	return p;
}

/* what is wrong with the range of a weekly event, '' if nothing */
function rangeProblem(from, until) {
	const yearly = (text) => parseDay(text)?.kind === 'yearly';
	if (!from) return 'repeat: “weekdays” needs “from”';
	if (yearly(from)) return yearly(until) ? '' : 'repeat: a season (“from” as MM-DD) needs “until” as MM-DD too';
	if (!validDate(from)) return 'repeat: “from” must be YYYY-MM-DD or MM-DD';
	return until && !validDate(until) ? 'repeat: “until” must be YYYY-MM-DD' : '';
}

/* ctx.lists as for places.json; without it set, the entries of "dates"
   and "except" are not checked */
function repeatProblems(repeat, ctx) {
	const weekdays = arr(repeat.weekdays).filter(isString);
	const unknown = weekdays.filter((w) => INBOX_WEEKDAYS.indexOf(w.trim().toLowerCase()) < 0);
	const p = unknown.map((w) => `repeat: unknown weekday ${q(w)} (use mo, di, mi, do, fr, sa, so)`);
	if (!weekdays.length && !arr(repeat.dates).length) p.push('repeat needs “weekdays” (with “from”) or “dates”');
	if (ctx && ctx.lists !== undefined) p.push(...dayEntryProblems(repeat, ctx.lists || {}));
	if (weekdays.length && !unknown.length) {
		const range = rangeProblem(str(repeat.from), str(repeat.until));
		if (range) p.push(range);
	}
	return p;
}

function inboxProblems(obj, ctx) {
	const p = [];
	if (!str(obj.title).trim()) p.push('“title” is missing');
	const repeat = obj.repeat;
	if (repeat === null || repeat === undefined) {
		if (!validDate(str(obj.date))) p.push('“date” must be a date YYYY-MM-DD');
		return p;
	}
	return isObject(repeat) ? p.concat(repeatProblems(repeat, ctx)) : p;
}

/* ---------- the files of an instance ---------- */

const RULES = {
	instance: instanceProblems,
	categories: categoriesProblems,
	places: placesProblems,
	source: sourceProblems,
	inbox: inboxProblems,
};
/* what the core does about a mistake in a file of each kind: after the
   path of the file, and as a sentence of its own */
const EFFECTS = {
	instance: ['stops openLitfass from starting', 'openLitfass does not start with it.'],
	categories: ['makes every fetch run fail', 'Every fetch run fails with it.'],
	places: ['keeps the site from being built', 'The site is not built with it.'],
	holidays: ['makes the whole inbox fail', 'The whole inbox fails with it.'],
	source: ['makes openLitfass skip this source', 'openLitfass skips this source because of it.'],
	inbox: ['makes openLitfass leave this event out', 'openLitfass leaves this event out because of it.'],
};

/* the kind of a file of an instance, '' if the core does not read it
   strictly; *.example.json are templates the core skips */
function kindOf(path) {
	if (path === 'instance.json') return 'instance';
	if (path === 'categories.json') return 'categories';
	if (path === 'places.json') return 'places';
	const m = /^(sources|inbox)\/[^/]+\.json$/.exec(path);
	if (!m || /\.example\.json$/.test(path)) return '';
	return m[1] === 'sources' ? 'source' : 'inbox';
}

/* Everything in obj, the parsed file at path, that the core refuses:
   texts without a full stop, e.g. 'unknown field “nme” (did you mean
   “name”?)'. ctx: see the functions of each kind; ctx.schema as in
   fieldProblems, the value rules are always those of the current core. */
function fileProblems(path, obj, ctx) {
	const kind = kindOf(path);
	if (!kind || !isObject(obj)) return [];
	return fieldProblems(kind, obj, ctx?.schema).concat(RULES[kind](obj, ctx || {}));
}

/* what the core refuses in a source: unknown fields and wrong values */
function sourceFileProblems(obj, ctx) {
	return fieldProblems('source', obj, ctx?.schema).concat(sourceProblems(obj, ctx || {}));
}

const effect = (kind) => EFFECTS[kind][0];
const effectSentence = (kind) => EFFECTS[kind][1];
const languages = { shipped: LANGUAGES, default: DEFAULT_LANGUAGE, tag: LANGUAGE_TAG };

export {
	CHOICES as choices,
	effect,
	effectSentence,
	fieldIssues,
	fieldProblems as fields,
	fileProblems as file,
	INT_RANGES as ranges,
	kindOf,
	languages,
	safeURL,
	sourceFileProblems as source,
};
