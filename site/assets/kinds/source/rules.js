/* openLitfass config: sources/<name>.json: what the form reports about a
   file. */
import { refProblems } from '../../instancerefs.js';
import { isEmpty } from '../../objects.js';
import { RE } from '../../patterns.js';
import { BOOL_TARGETS, FORMAT_TARGETS } from './mappingfields.js';
import { requestProblems, WHOLE_PLACEHOLDER } from './requests.js';

/* authEnv names a variable, never holds the credentials (core: config.ValidateAuthEnv) */
function authEnvProblems(obj) {
	const name = obj.authEnv;
	if (!name) return [];
	if (/^(basic|bearer):/i.test(name) || /[:\s]/.test(name)) {
		return [
			'Credentials variable: this looks like a password or token. Remove it now and enter only the name of the environment variable (e.g. OL_AUTH_VERANSTALTER); source files are public.',
		];
	}
	const p = [];
	if (!/^OL_AUTH_[A-Z0-9_]+$/.test(name))
		p.push(
			'Credentials variable: the name must start with OL_AUTH_ followed by A–Z, 0–9 or _, e.g. OL_AUTH_VERANSTALTER.',
		);
	if (!obj.preset && !/^https:\/\/[^/?#]/i.test(obj.url || ''))
		p.push('Credentials variable: credentials are only sent over https; the URL must start with https://.');
	if (!obj.permission) p.push('Credentials variable is set: record in Permission who granted access and when.');
	return p;
}

/* categories and places a source refers to that the instance lacks */
function sourceRefProblems(obj) {
	const catRefs = [];
	Object.keys(obj.categoryMap || {}).forEach((from) =>
		catRefs.push({ where: `Category map “${from}”`, value: obj.categoryMap[from] }),
	);
	(obj.categoryRules || []).forEach((r) => {
		if (r?.category) catRefs.push({ where: `Category rule “${r.regex}”`, value: r.category });
	});
	(obj.categories || []).forEach((name) => catRefs.push({ where: 'Allowed categories', value: name }));
	const mapping = obj.mapping || {};
	if (mapping.category?.default)
		catRefs.push({ where: 'Field mapping, category default', value: mapping.category.default });
	const placeRefs = [];
	if (obj.place) placeRefs.push({ where: 'Place', value: obj.place });
	if (mapping.placeRef?.default)
		placeRefs.push({ where: 'Field mapping, placeRef default', value: mapping.placeRef.default });
	return refProblems(catRefs, placeRefs);
}

const MAPPED_TYPES = ['rss', 'json', 'html'];

/* a rule of the field mapping as the form takes it; '' if it is fine */
function ruleProblem(r) {
	if (r.target === 'price') return 'Use the form “Price” below for the price.';
	const bool = BOOL_TARGETS.indexOf(r.target) >= 0;
	if (bool && (r.template || r.regex || r.format || r.default)) return 'Attributes only take a path and “equals”.';
	if (!bool && r.equals) return '“equals” is only for attributes.';
	if (r.format && FORMAT_TARGETS.indexOf(r.target) < 0) return '“format” is only for start, end and endDate.';
	if (!r.path && !r.template && !r.default) return 'Give a path, a template or a default.';
	return '';
}

function fileProblems(stem) {
	const p = [];
	if (!stem) p.push('Give the file a name.');
	else if (!/^[A-Za-z0-9_.-]+$/.test(stem))
		p.push('The file name should only contain letters, digits, “-”, “_” and “.”.');
	if (/\.example$/i.test(stem)) p.push('Files ending in .example.json are templates and are not loaded.');
	return p;
}

/* what every source is checked for, with a preset or without */
function commonProblems(obj) {
	const p = [];
	if ((obj.ignoreRobots || obj.ignoreTdm || obj.ignoreNoindex) && !obj.permission)
		p.push('An Ignore box is ticked: record in Permission who allowed it and when.');
	p.push(...authEnvProblems(obj));
	if (obj.categories) p.push('“Allowed categories” is deprecated: use the category filter instead.');
	return p;
}

/* the parameters of a source against its preset; `preset` is undefined if
   the core has none of that name */
function presetProblems(obj, preset, loaded) {
	if (!preset) {
		return loaded
			? [`The core of this config UI has no preset “${obj.preset}”; check the name or the core version.`]
			: [];
	}
	const p = [];
	const known = preset.params || {};
	const params = obj.params || {};
	Object.keys(known).forEach((key) => {
		if (known[key].required && !params[key]) p.push(`Preset: “${known[key].label || key}” is required.`);
	});
	Object.keys(params).forEach((key) => {
		if (!(key in known)) p.push(`Preset: “${obj.preset}” has no parameter “${key}”.`);
	});
	return p;
}

function urlProblems(obj) {
	if (!obj.url) return ['The URL is required.'];
	if (!WHOLE_PLACEHOLDER.test(obj.url) && !RE.url.test(obj.url))
		return ['The URL must start with https:// (or http://).'];
	return [];
}

function areaProblems(a) {
	if (!a) return [];
	if (typeof a.lat !== 'number' || typeof a.lng !== 'number' || typeof a.radiusKm !== 'number')
		return ['Area: give latitude, longitude and radius, or none of them.'];
	if (a.lat < -90 || a.lat > 90 || a.lng < -180 || a.lng > 180)
		return ['Area: latitude must be between -90 and 90, longitude between -180 and 180.'];
	return a.radiusKm > 0 ? [] : ['Area: the radius must be greater than 0.'];
}

/* what only one type of source is checked for */
function typeProblems(obj) {
	const p = [];
	if (obj.type === 'wcs' && !obj.wcsTypeIds) p.push('wcs: without type IDs the plugin also returns its demo classes.');
	if (obj.type === 'wcs' && obj.url && /admin-ajax/.test(obj.url))
		p.push('wcs: the URL is the site’s base URL, not the admin-ajax.php endpoint.');
	p.push(...areaProblems(obj.area));
	if (obj.type === 'openlitfass' && !(Number(obj.priority) < 0))
		p.push('openlitfass: a negative priority lets your own sources win when both report an event.');
	if (obj.type === 'html' && !obj.itemSelector) p.push('html: the item selector is required.');
	if (obj.type === 'html' && (!obj.extract || isEmpty(obj.extract)))
		p.push('html: add the values to read from each event (extract).');
	if (obj.itemSelector && /,/.test(obj.itemSelector)) p.push('Selector lists (“,”) are not supported.');
	return p;
}

/* the extracted values a rule reads: its path and the names in its template */
function valuesRead(rule) {
	const refs = rule.path ? [rule.path] : [];
	(rule.template || '').replace(/\{([^}]+)\}/g, (all, inner) => {
		inner.split('|').forEach((n) => refs.push(n.trim()));
		return all;
	});
	return refs;
}

/* rules of an html source that read a value the page does not extract */
function extractRefProblems(obj) {
	if (obj.type !== 'html' || !obj.extract) return [];
	const names = Object.keys(obj.extract).concat(obj.sectionSelector ? ['section'] : []);
	const mapping = obj.mapping || {};
	const p = [];
	Object.keys(mapping).forEach((target) => {
		valuesRead(mapping[target]).forEach((ref) => {
			if (names.indexOf(ref) < 0) p.push(`${target}: “${ref}” is not one of the extracted values.`);
		});
	});
	return p;
}

function mappingProblems(obj) {
	if (MAPPED_TYPES.indexOf(obj.type) < 0) return [];
	const p = [];
	const m = obj.mapping || {};
	if (!m.title) p.push('The field mapping needs a rule for title.');
	const pr = m.price || {};
	if (pr.amountPath && (pr.advancePath || pr.doorPath))
		p.push(
			'Price: an amount path next to an advance or door path is ignored; the core uses only the advance and door prices and logs a warning. Clear one of them.',
		);
	if (!m.start && !m.date && !m.dateRange) p.push('The field mapping needs a rule for start (or date, or dateRange).');
	if (obj.type === 'rss' && m.start && m.start.path === 'pubdate')
		p.push('rss: pubDate is often the date of the post, not of the event. Check a few entries against the website.');
	return p.concat(extractRefProblems(obj));
}

/**
 * What the form reports about a source, without the references to the
 * instance.
 *
 * @param {Record<string, any>} obj the file
 * @param {{ stem: string, preset?: Record<string, any>, presetsLoaded?: boolean, pendingVariables?: boolean }} form
 *   the file name without ".json", the preset the file names (if the core
 *   has it), whether the presets are loaded, and whether variables wait in
 *   the form of a step
 * @returns {string[]}
 */
function sourceProblems(obj, form) {
	const p = fileProblems(form.stem).concat(commonProblems(obj));
	if (obj.preset) return p.concat(presetProblems(obj, form.preset, form.presetsLoaded));
	p.push(...urlProblems(obj), ...requestProblems(obj));
	if (form.pendingVariables)
		p.push('The variables below “Steps” are not part of the file yet: press “Add step” or “Save changes”.');
	if (obj.homepage && !RE.url.test(obj.homepage)) p.push('The homepage must be an absolute URL.');
	return p.concat(typeProblems(obj), mappingProblems(obj));
}

export { authEnvProblems, MAPPED_TYPES, ruleProblem, sourceProblems, sourceRefProblems };
