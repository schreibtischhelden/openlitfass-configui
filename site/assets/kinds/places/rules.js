/* openLitfass config: places.json: what the form reports about a file.
   No DOM. */
import { isEmpty } from '../../objects.js';
import { RE } from '../../patterns.js';
import { ORIGIN_DETAILS } from './fields.js';

/* the day a detail was checked: a real date, not after `today` */
function checkedProblem(checked, today) {
	const [y, mo, day] = checked.split('-').map(Number);
	const dt = new Date(y, mo - 1, day);
	if (!RE.date.test(checked) || dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== day)
		return '“checked” must be a date YYYY-MM-DD.';
	const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
	return dt > limit ? '“checked” lies in the future.' : '';
}

/* the source of one detail of a place */
function detailOriginProblems(pl, key, today) {
	const p = [];
	const o = pl.origin[key] || {};
	const d = ORIGIN_DETAILS.find((x) => x.key === key);
	const what = d ? d.label : key;
	if (!d) p.push(`“${key}” cannot have a source.`);
	else if (isEmpty(pl[key])) p.push(`${what} has a source but no value.`);
	if (!(o.name || '').trim()) p.push(`${what}: the source needs a name.`);
	else if (o.name.length > 100) p.push(`${what}: the source name is longer than 100 characters.`);
	if (o.url && !/^https?:\/\/[^\s/?#]+/i.test(o.url))
		p.push(`${what}: the source link must start with http:// or https://.`);
	const checked = o.checked ? checkedProblem(o.checked, today) : '';
	if (checked) p.push(`${what}: ${checked}`);
	return p;
}

/**
 * Problems of one place's origin, as the core checks them.
 *
 * @param {Record<string, any>} pl
 * @param {Date} [today]
 * @returns {string[]}
 */
function originProblems(pl, today = new Date()) {
	const p = [];
	Object.keys(pl.origin || {}).forEach((key) => {
		p.push(...detailOriginProblems(pl, key, today));
	});
	return p;
}

/* one place; `seen` maps the ids and refs of the places before it to
   their place */
function placeProblems(pl, obj, types, seen) {
	const p = [];
	if (!RE.id.test(pl.id || ''))
		p.push(`Place “${pl.name || pl.id}”: the ID may only contain lower-case letters, digits and hyphens.`);
	if (types.indexOf(pl.type) < 0)
		p.push(`Place “${pl.id}”: the type “${pl.type || ''}” is not one of the place types.`);
	[pl.id].concat(pl.refs || []).forEach((ref) => {
		if (!ref) return;
		if (seen[ref] && seen[ref] !== pl.id)
			p.push(`“${ref}” is used by “${seen[ref]}” and “${pl.id}”; IDs and refs must be unique.`);
		seen[ref] = pl.id;
	});
	if ((pl.lat === undefined) !== (pl.lon === undefined))
		p.push(`Place “${pl.id}”: give both latitude and longitude, or neither.`);
	if (/\bPH\b/i.test(pl.hours || '') && !obj.publicHolidays)
		p.push(`Place “${pl.id}”: the hours use PH, so name the day list of the public holidays below.`);
	return p;
}

/**
 * What is wrong with a places.json, as sentences for the user.
 *
 * @param {{ types: Record<string, any>[], places: Record<string, any>[], publicHolidays?: string }} obj
 * @param {Date} [today]
 * @returns {string[]}
 */
function placesProblems(obj, today = new Date()) {
	const p = [];
	const types = obj.types.map((t) => t.name);
	if (!obj.types.length) p.push('Add at least one place type.');
	obj.types.forEach((t) => {
		if (!t.icon?.length) p.push(`Type “${t.name}” has no icon.`);
	});
	const seen = {};
	obj.places.forEach((pl) => {
		p.push(...placeProblems(pl, obj, types, seen));
		originProblems(pl, today).forEach((msg) => p.push(`Place “${pl.id}”: ${msg}`));
	});
	return p;
}

/* what the place form refuses in an entry, '' if nothing */
function placeEntryProblem(pl, types) {
	if (types.length && types.indexOf(pl.type) < 0) return `The type “${pl.type}” is not one of the place types.`;
	if ((pl.refs || []).indexOf(pl.id) >= 0) return 'A ref must not equal the ID.';
	return originProblems(pl)[0] || '';
}

/* gives the places of one type another type; returns how many */
function retype(places, from, to) {
	let count = 0;
	places.forEach((pl) => {
		if (pl.type === from) {
			pl.type = to;
			count++;
		}
	});
	return count;
}

export { originProblems, placeEntryProblem, placesProblems, retype };
