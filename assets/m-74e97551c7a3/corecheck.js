/* openLitfass config: what the core refuses in the files of an instance.
   The core reads them strictly: a field it does not know, a value of the
   wrong type or outside its range stops it (instance.json), fails the fetch
   run (categories.json) or the site build (places.json), or makes it skip
   the file (sources/, inbox/). The functions here find these mistakes
   before the files reach an instance. Unknown fields are reported, never
   removed.

   A problem is { path, code, values }: the JSON path of the value, the cause
   and what its sentence needs (assets/messages.js has the words).

   The field names and types come from the core's structs
   (assets/schema/core/), the rules for values from its loaders; the parity
   tests (tests/corecheck) hold both to the core. Pure functions, no DOM. */

import { parseDay, validDate } from './days.js';
import { mapProblems } from './kinds/instance/map.js';
import { HoursError, parseHours } from './openinghours.js';
import { instance } from './schema/fields/instance.js';
import { keyFor } from './schema/names.js';
import { choiceFor, unknown } from './schema/values.js';
import { CURRENT_SCHEMA } from './schema/versions.js';
import { t } from './texts/t.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const str = (v) => (typeof v === 'string' ? v : '');
const arr = (v) => (Array.isArray(v) ? v : []);
const has = (obj, key) => Object.hasOwn(obj, key);
/** @returns {import('./messages.js').Cause} */
const found = (path, code, values) => (values ? { path, code, values } : { path, code });

/* ---------- field names and types (strictjson, encoding/json) ---------- */

/* the cause for a value a plain type of the schema does not accept */
const TYPE_CODES = { s: 'text', b: 'boolean', i: 'integer', u: 'integer', f: 'number' };

const join = (path, key) => (path ? `${path}.${key}` : key);

/* what a plain type of the schema accepts */
const TYPE_CHECKS = {
	s: isString,
	b: (v) => typeof v === 'boolean',
	i: (v) => Number.isInteger(v),
	u: (v) => Number.isInteger(v) && v >= 0,
	f: (v) => typeof v === 'number',
};
const note = (out, path, code, values) => out.push(found(path, code, values));

/* the types of the known fields of a { c: fields } or { o: fields } node; o
   takes objects only, c is a type that decodes itself and also takes a short
   form, e.g. a text */
function walkFields(node, value, path, out) {
	if (!isObject(value)) {
		if (node.o) note(out, path, 'object');
		return;
	}
	const fields = node.o || node.c;
	Object.keys(value).forEach((key) => {
		const name = keyFor(fields, key);
		if (name) walk(fields[name], value[key], join(path, key), out);
	});
}

function walk(node, value, path, out) {
	if (value === null || value === undefined || node === '*') return;
	if (typeof node === 'string') {
		if (node === 'u' && Number.isInteger(value) && value < 0) note(out, path, 'min', { min: 0 });
		else if (!TYPE_CHECKS[node](value)) note(out, path, TYPE_CODES[node]);
	} else if (node.l) {
		if (!Array.isArray(value)) note(out, path, 'list');
		else value.forEach((v, i) => walk(node.l, v, `${path}[${i}]`, out));
	} else if (node.m) {
		if (!isObject(value)) note(out, path, 'object');
		else Object.keys(value).forEach((key) => walk(node.m, value[key], join(path, key), out));
	} else {
		walkFields(node, value, path, out);
	}
}

/* the fields of obj, a file of the given kind, that the core does not
   know (unknown() of assets/schema/values.js) or cannot decode, each with its
   JSON path. What the day lists of
   holidays.json say is checked by assets/daylists.js. schema: the
   generated part of the version of the format to check against (load() of
   assets/schema/versions.js) */
function fieldIssues(kind, obj, schema = CURRENT_SCHEMA) {
	if (!KINDS.includes(kind) || !isObject(obj)) return [];
	const out = unknown(schema[kind], obj).map(({ path, near }) =>
		found(path, 'unknown', near ? { name: path, near } : { name: path }),
	);
	walk(schema[kind], obj, '', out);
	return out;
}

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

/* the limits and choices are written in the schema only; those of the current
   core count for every version of the format */
const { language: LANGUAGE, languages: LANGUAGES } = instance.fields;
const LANGUAGE_TAG = new RegExp(`^(?:${LANGUAGE.pattern})$`);
const INSTANCE_ENTRIES = Object.entries(instance.fields);
const INT_RANGES = INSTANCE_ENTRIES.filter(([, entry]) => entry.control === 'number');
const CHOICES = INSTANCE_ENTRIES.filter(([, entry]) => entry.control === 'select');

/* what the core takes as the language of content (langtag.Parse) */
const isTagOrEmpty = (value) => !str(value) || LANGUAGE_TAG.test(str(value));

/* the further languages of instance.json */
function languagesProblems({ language, languages }) {
	if (!Array.isArray(languages)) return [];
	const p = [];
	const seen = [];
	const at = (code, values) => p.push(found('languages', code, values));
	languages.filter(isString).forEach((entry) => {
		const value = entry.trim().toLowerCase();
		if (!LANGUAGES.choices.includes(value)) at('language-none', { value, known: LANGUAGES.choices.join(' and ') });
		else if (seen.indexOf(value) >= 0) at('language-twice', { value });
		else seen.push(value);
	});
	const tagged = LANGUAGE_TAG.test(str(language));
	const value = (tagged ? str(language).trim() : String(LANGUAGE.default)).split('-')[0].toLowerCase();
	if (seen.indexOf(value) >= 0) at('language-base', { value, byDefault: String(LANGUAGE.default) });
	return p;
}

/* the sides of the area of the map */
function areaRanges(area) {
	return Object.entries(instance.fields.mapArea.fields)
		.filter(([side, { min, max }]) => area?.[side] < min || area?.[side] > max)
		.map(([side, { min, max }]) => found(`mapArea.${side}`, 'range', { min, max }));
}

/* schemaVersion is not looked at here: assets/migrations.js knows the
   formats */
function instanceProblems(obj) {
	const p = [];
	if (!str(obj.name).trim()) p.push(found('name', 'required'));
	const zone = str(obj.timezone);
	if (zone && !validTimeZone(zone)) p.push(found('timezone', 'timezone', { value: zone }));
	const language = str(obj.language);
	if (language && !LANGUAGE_TAG.test(language)) p.push(found('language', 'pattern'));
	if (!isTagOrEmpty(obj.contentLanguage)) p.push(found('contentLanguage', 'pattern'));
	p.push(...languagesProblems(obj), ...languageProblems(obj.translations));
	INT_RANGES.forEach(([key, { min, max, zeroUnset }]) => {
		const v = obj[key];
		if (!Number.isInteger(v) || (zeroUnset && v === 0)) return;
		if (v < min || v > max) p.push(found(key, 'range', { min, max }));
	});
	p.push(...areaRanges(obj.mapArea), ...mapProblems(obj));
	CHOICES.forEach(([key, entry]) => {
		const v = str(obj[key]);
		if (v && choiceFor(entry, v) === undefined) p.push(found(key, 'choice', { value: v }));
	});
	return p;
}

/* ---------- categories.json (categories.Load) ---------- */

/* the name and icon of category number i + 1; names: those before it */
function categoryProblems(category, i, names) {
	const name = str(category.name);
	const at = `categories[${i}]`;
	if (!name) return [found(`${at}.name`, 'required')];
	const p = arr(category.icon).length ? [] : [found(`${at}.icon`, 'required')];
	if (names.has(name)) p.push(found(`${at}.name`, 'unique', { value: name }));
	return p;
}

/* a group is another category, and only one level deep */
function groupProblems(entries, names, groups) {
	return entries.flatMap(([c, i]) => {
		const name = str(c.name);
		const group = str(c.group);
		const path = `categories[${i}].group`;
		if (!name || !group) return [];
		if (group === name) return [found(path, 'group-self')];
		if (!names.has(group)) return [found(path, 'group-unknown', { value: group })];
		return groups.has(group) ? [found(path, 'group-nested', { value: group })] : [];
	});
}

function categoriesProblems(obj) {
	const p = [];
	const fallback = str(obj.fallback);
	if (!fallback) p.push(found('fallback', 'required'));
	const entries = arr(obj.categories)
		.map((c, i) => [c, i])
		.filter(([c]) => isObject(c));
	if (!entries.length) {
		p.push(found('categories', 'required'));
		return p;
	}
	const names = new Set();
	const groups = new Set();
	entries.forEach(([c, i]) => {
		p.push(...categoryProblems(c, i, names));
		if (!str(c.name)) return;
		names.add(c.name);
		if (str(c.group)) groups.add(c.name);
	});
	if (fallback && !names.has(fallback)) p.push(found('fallback', 'fallback-unknown', { value: fallback }));
	p.push(...groupProblems(entries, names, groups));
	return p;
}

/* ---------- places.json (places.Load, site.writePlaces) ---------- */

const PLACE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const ORIGIN_FIELDS = ['address', 'description', 'hours', 'openingHours', 'season', 'url'];
const PLACE_FEATURES = ['free', 'family', 'ticket', 'registration'];
const MAX_ORIGIN_NAME = 100;
/* a detail is called by the label of its choice */
const ORIGIN_LABEL = (key) => t(`places.places.*.origin.key.choice.${key}`);

function isoDate(date) {
	const two = (n) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/* what is wrong with the source of one detail of a place */
function originProblem(place, key, o, limit) {
	const at = (field, code, values) => found(`origin.${key}.${field}`, code, values);
	if (ORIGIN_FIELDS.indexOf(key) < 0) return at('name', 'origin-detail', { value: key });
	if (!str(place[key]).trim()) return at('name', 'origin-empty', { detail: ORIGIN_LABEL(key) });
	if (!str(o.name).trim()) return at('name', 'required');
	if (Array.from(o.name).length > MAX_ORIGIN_NAME) return at('name', 'maxLength', { max: MAX_ORIGIN_NAME });
	if (str(o.url) && !safeURL(o.url)) return at('url', 'pattern');
	if (str(o.checked) && !validDate(o.checked)) return at('checked', 'checked-date');
	return str(o.checked) > limit ? at('checked', 'checked-future') : null;
}

function originProblems(place) {
	const origin = isObject(place.origin) ? place.origin : {};
	// one day of slack, as in the core
	const today = new Date();
	const limit = isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
	return Object.keys(origin)
		.sort()
		.map((key) => originProblem(place, key, isObject(origin[key]) ? origin[key] : {}, limit))
		.filter(Boolean);
}

/* what is wrong with the id of a place, null if nothing; ids: the ids of the
   places before it */
function idProblem(id, ids) {
	if (!id) return found('id', 'required');
	if (!PLACE_ID.test(id)) return found('id', 'pattern');
	return ids.has(id) ? found('id', 'unique', { value: id }) : null;
}

/* the opening hours of a place; hasHolidays: “publicHolidays” names a list */
function hoursProblem(hours, hasHolidays) {
	if (!hours.trim()) return null;
	try {
		if (parseHours(hours).ph && !hasHolidays) return found('hours', 'hours-holidays');
	} catch (e) {
		if (!(e instanceof HoursError)) throw e;
		return found('hours', 'hours', { reason: e.message });
	}
	return null;
}

function typeProblem(type, types) {
	if (!type) return found('type', 'required');
	return types.has(type) ? null : found('type', 'place-type', { value: type });
}

/* the shape of the languages of an instance (instance.InterfaceLanguages) */
const CONTENT_LANGUAGE = /^[a-z]{2,3}$/;

/* the languages of "translations" the core does not take */
const languageProblems = (translations) =>
	Object.keys(isObject(translations) ? translations : {})
		.filter((language) => !CONTENT_LANGUAGE.test(language))
		.map((value) => found(`translations.${value}`, 'language', { value }));

/* the features of a place the core does not know */
const featureProblems = (features) =>
	arr(features)
		.filter((value) => isString(value) && !PLACE_FEATURES.includes(value))
		.map((value) => found('features', 'choice', { value }));

/* what is wrong with one place apart from its id and refs; the paths are
   below the place */
function placeProblems(place, types, hasHolidays) {
	const p = [];
	if (!str(place.name).trim()) p.push(found('name', 'required'));
	if (str(place.url) && !safeURL(place.url)) p.push(found('url', 'pattern'));
	p.push(typeProblem(str(place.type), types), ...originProblems(place));
	p.push(hoursProblem(str(place.hours), hasHolidays));
	p.push(...languageProblems(place.translations));
	p.push(...featureProblems(place.features));
	return p.filter(Boolean);
}

/* a ref must lead to exactly one place */
function refProblems(places, ids) {
	const p = [];
	const refs = new Map();
	places.forEach((place, i) => {
		const id = str(place.id);
		const path = `places[${i}].refs`;
		arr(place.refs)
			.filter(isString)
			.forEach((ref) => {
				if (ref.trim() !== ref || ref === '') p.push(found(path, 'ref-blank'));
				else if (ref === id) p.push(found(path, 'ref-own'));
				else if (ids.has(ref)) p.push(found(path, 'ref-taken', { value: ref, id: ref }));
				else if (refs.has(ref)) p.push(found(path, 'ref-taken', { value: ref, id: refs.get(ref) }));
				refs.set(ref, id);
			});
	});
	return p;
}

/* ctx.lists: the day lists of holidays.json ({ name: [entries] }), null
   if the instance has none; ctx.listsBroken: the core cannot read
   holidays.json. Without ctx.lists set, publicHolidays is not followed. */
function holidayListProblem(name, ctx) {
	if (!name || !ctx || ctx.lists === undefined) return null;
	if (ctx.listsBroken) return found('publicHolidays', 'holidays-broken');
	if (ctx.lists && has(ctx.lists, name)) return null;
	return found('publicHolidays', 'holidays-unknown', { value: name });
}

/* every type has a name and an icon */
function typeListProblems(types, names) {
	return arr(types).flatMap((t, i) => {
		const type = isObject(t) ? t : {};
		const p = str(type.name) ? [] : [found(`types[${i}].name`, 'required')];
		if (!arr(type.icon).length) p.push(found(`types[${i}].icon`, 'required'));
		if (!p.length) names.add(type.name);
		return p;
	});
}

function placesProblems(obj, ctx) {
	const types = new Set();
	const p = typeListProblems(obj.types, types);
	const publicHolidays = str(obj.publicHolidays);
	const places = arr(obj.places).map((place) => (isObject(place) ? place : {}));
	const ids = new Set();
	places.forEach((place, i) => {
		const id = str(place.id);
		const own = [idProblem(id, ids), ...placeProblems(place, types, !!publicHolidays)].filter(Boolean);
		ids.add(id);
		p.push(...own.map((problem) => ({ ...problem, path: `places[${i}].${problem.path}` })));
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
function presetValues(preset, params, p) {
	const given = isObject(params) ? params : {};
	const declared = isObject(preset.params) ? preset.params : {};
	Object.keys(given).forEach((key) => {
		if (!has(declared, key)) p.push(found(`params.${key}`, 'preset-param', { value: key }));
	});
	const values = {};
	Object.keys(declared)
		.sort()
		.forEach((key) => {
			const value = str(given[key]).trim() || str(declared[key].default);
			if (!value && declared[key].required)
				p.push(found(`params.${key}`, 'preset-required', { name: declared[key].label || key }));
			values[key] = value;
		});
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
		p.push(found('preset', 'preset-unknown', { value: name }));
		return { base: {}, complete: false };
	}
	if (!preset) return { base: {}, complete: false };
	const values = presetValues(preset, obj.params, p);
	const fill = (text) => Object.keys(values).reduce((s, key) => s.split(`{${key}}`).join(values[key]), str(text));
	const source = isObject(preset.source) ? preset.source : {};
	const base = { type: fill(source.type), url: fill(source.url), authEnv: fill(source.authEnv), area: source.area };
	return { base: base, complete: true };
}

/* what is wrong with the area of a source, null if nothing */
function areaProblem(area) {
	if (!isObject(area)) return null;
	const num = (v) => (typeof v === 'number' ? v : 0);
	for (const [key, limit] of Object.entries({ lat: 90, lng: 180 })) {
		if (Math.abs(num(area[key])) > limit) return found(`area.${key}`, 'range', { min: -limit, max: limit });
	}
	if (num(area.radiusKm) > 0) return null;
	const missing = area.radiusKm === undefined || area.radiusKm === null;
	return found('area.radiusKm', missing ? 'area-incomplete' : 'radius');
}

/* the cause for a name of a variable the core does not take, '' if it does */
function authEnvCode(name) {
	if (AUTH_ENV.test(name)) return '';
	return /^(basic|bearer):/i.test(name) || /[:\s]/.test(name) ? 'auth-secret' : 'auth-name';
}

/* what is wrong with the credentials of a source, null if nothing */
function authProblem(authEnv, url, complete) {
	if (!authEnv) return null;
	const code = authEnvCode(authEnv) || (complete && !httpsURL(url) ? 'auth-https' : '');
	return code ? found('authEnv', code) : null;
}

function typeOfSource(type) {
	if (SOURCE_TYPES.indexOf(type) >= 0) return null;
	return type ? found('type', 'choice', { value: type }) : found('type', 'required');
}

/* what is wrong with the languages of a source (config.resolveTranslations);
   source: the type and the variable with the credentials of the source itself */
function translationProblems({ preset, translations }, source) {
	if (!isObject(translations) || !Object.keys(translations).length) return [];
	if (source.type === 'openlitfass') return [found('translations', 'translations-type')];
	const ofLanguage = ([language, value]) => {
		const own = isObject(value) ? value : {};
		const at = `translations.${language}`;
		const needsHttps = source.authEnv && str(own.url) && !httpsURL(own.url);
		return [
			...(!preset && isObject(own.params) && Object.keys(own.params).length
				? [found(`${at}.params`, 'params-preset')]
				: []),
			...(needsHttps ? [found(`${at}.url`, 'translation-https')] : []),
		];
	};
	return [...languageProblems(translations), ...Object.entries(translations).flatMap(ofLanguage)];
}

/* the language of a source, which its other languages must not repeat
   (config.checkLanguage) */
function sourceLanguageProblems(language, translations) {
	if (!language) return [];
	if (!isTagOrEmpty(language)) return [found('language', 'pattern')];
	const value = language.trim().split('-')[0].toLowerCase();
	const isRepeated = isObject(translations) && Object.hasOwn(translations, value);
	return isRepeated ? [found(`translations.${value}`, 'language-own', { value })] : [];
}

/* ctx.presets: the presets of the core ({ name: preset }), or not set if
   they are not known; then what a preset provides is not checked. */
function sourceProblems(obj, ctx) {
	const p = [];
	const { base, complete } = presetBase(obj, ctx?.presets, p);
	// the file is decoded on top of the preset: null leaves its value
	const pick = (key) => (obj[key] === null || obj[key] === undefined ? base[key] : obj[key]);
	p.push(areaProblem(pick('area')), authProblem(str(pick('authEnv')), str(pick('url')), complete));
	if (complete) p.push(typeOfSource(str(pick('type'))));
	p.push(...sourceLanguageProblems(str(pick('language')), obj.translations));
	p.push(...translationProblems(obj, { type: str(pick('type')), authEnv: str(pick('authEnv')) }));
	return p.filter(Boolean);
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
	return ['dates', 'except'].flatMap((key) =>
		arr(repeat[key]).flatMap((entry, i) =>
			isString(entry) && !has(lists, entry.trim()) && !parseDay(entry)
				? [found(`repeat.${key}[${i}]`, 'day-entry', { value: entry })]
				: [],
		),
	);
}

/* what is wrong with the range of a weekly event, null if nothing */
function rangeProblem(from, until) {
	const yearly = (text) => parseDay(text)?.kind === 'yearly';
	if (!from) return found('repeat.from', 'from-missing');
	if (yearly(from)) return yearly(until) ? null : found('repeat.until', until ? 'season-form' : 'season-until');
	if (!validDate(from)) return found('repeat.from', 'pattern');
	return until && !validDate(until) ? found('repeat.until', 'pattern') : null;
}

/* ctx.lists as for places.json; without it set, the entries of "dates"
   and "except" are not checked */
function repeatProblems(repeat, ctx) {
	const weekdays = arr(repeat.weekdays).filter(isString);
	const wrong = weekdays.filter((w) => INBOX_WEEKDAYS.indexOf(w.trim().toLowerCase()) < 0);
	const p = wrong.map((value) => found('repeat.weekdays', 'weekday', { value }));
	if (!weekdays.length && !arr(repeat.dates).length) p.push(found('repeat.weekdays', 'repeat-empty'));
	if (ctx && ctx.lists !== undefined) p.push(...dayEntryProblems(repeat, ctx.lists || {}));
	if (weekdays.length && !wrong.length) {
		const range = rangeProblem(str(repeat.from), str(repeat.until));
		if (range) p.push(range);
	}
	return p;
}

function inboxProblems(obj, ctx) {
	const p = [];
	if (!str(obj.title).trim()) p.push(found('title', 'required'));
	if (!isTagOrEmpty(obj.language)) p.push(found('language', 'pattern'));
	const repeat = obj.repeat;
	if (repeat === null || repeat === undefined) {
		if (!validDate(str(obj.date))) p.push(found('date', str(obj.date) ? 'pattern' : 'date-or-repeat'));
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
/* the kinds of the files the core reads strictly, and the day lists, of which
   it checks the types */
const KINDS = [...Object.keys(RULES), 'holidays'];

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

/* everything in obj, the parsed file at path, that the core refuses. ctx: see
   the functions of each kind; ctx.schema as in fieldIssues, the value rules
   are always those of the current core. */
function fileProblems(path, obj, ctx) {
	const kind = kindOf(path);
	if (!kind || !isObject(obj)) return [];
	return fieldIssues(kind, obj, ctx?.schema).concat(RULES[kind](obj, ctx || {}));
}

/* what the core refuses in a source: unknown fields and wrong values */
function sourceFileProblems(obj, ctx) {
	return fieldIssues('source', obj, ctx?.schema).concat(sourceProblems(obj, ctx || {}));
}

export {
	authEnvCode,
	fieldIssues,
	fileProblems as file,
	kindOf,
	safeURL,
	sourceFileProblems as source,
	sourceLanguageProblems,
};
