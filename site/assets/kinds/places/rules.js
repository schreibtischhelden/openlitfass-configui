/* openLitfass config: places.json: what the schema alone cannot say about a
   file. No DOM. */
import { validDate } from '../../days.js';
import { hoursProblem, parseHours } from '../../openinghours.js';
import { isBlank } from '../../schema/values.js';
import { t, texts } from '../../texts/t.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
/* the entries of a list of the file, which may hold anything */
const listOf = (value) => (Array.isArray(value) ? value : []);
const objectsOf = (value) => listOf(value).map((one) => (isObject(one) ? one : {}));

/* the day a detail was checked: a real date, at most one day after `today`,
   as in the core */
function checkedProblem(checked, today) {
	if (!validDate(checked)) return '“Checked” must be a date, YYYY-MM-DD.';
	const [year, month, day] = checked.split('-').map(Number);
	const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
	return new Date(year, month - 1, day) > limit ? '“Checked” must not lie in the future.' : '';
}

/* what is wrong with the source of one detail; the paths are below it */
function sourceProblems(place, key, today) {
	const label = `places.places.*.origin.key.choice.${key}`;
	const checked = place.origin[key]?.checked;
	const late = checked ? checkedProblem(String(checked), today) : '';
	const problems = late ? [{ path: 'checked', text: late, blocks: true }] : [];
	if (!Object.hasOwn(texts, label))
		return [{ path: 'name', text: `“${key}” is no detail that can have a source.`, blocks: true }, ...problems];
	if (!isBlank(place[key])) return problems;
	return [{ path: 'name', text: `“${t(label)}” has a source but no value.`, blocks: true }, ...problems];
}

const originProblems = (place, today) =>
	Object.keys(isObject(place.origin) ? place.origin : {}).flatMap((key) =>
		sourceProblems(place, key, today).map((problem) => ({ ...problem, path: `origin.${key}.${problem.path}` })),
	);

function typeProblems({ type }, types) {
	if (!type || types.includes(type)) return [];
	// without any type yet, the places may come first
	return [{ path: 'type', text: `The type “${type}” is not one of the place types.`, blocks: types.length > 0 }];
}

function coordinateProblems({ lat, lon }) {
	if (isBlank(lat) === isBlank(lon)) return [];
	return [{ path: isBlank(lat) ? 'lat' : 'lon', text: 'Give both latitude and longitude, or neither.' }];
}

function openingProblems({ hours }, publicHolidays) {
	if (typeof hours !== 'string' || !hours.trim()) return [];
	const wrong = hoursProblem(hours);
	if (wrong) return [{ path: 'hours', text: `The core cannot read these hours: ${wrong}.` }];
	if (publicHolidays || !parseHours(hours).ph) return [];
	return [{ path: 'hours', text: 'The hours use PH, so name the day list of the public holidays below.' }];
}

/* a ref leads to one place: it is neither an id nor a ref of another one */
function refProblems(place, i, places) {
	return listOf(place.refs).flatMap((ref) => {
		if (ref === place.id) return [{ path: 'refs', text: 'A ref must not equal the ID.', blocks: true }];
		const other = places.find((one, at) => at !== i && (one.id === ref || (at < i && listOf(one.refs).includes(ref))));
		return other
			? [{ path: 'refs', text: `“${ref}” is used by “${other.id}” as well; IDs and refs must be unique.` }]
			: [];
	});
}

/**
 * The type of a place is one of the types, refs are unique, coordinates come
 * in pairs, the core can read the hours, and a source belongs to a detail
 * that has a value.
 *
 * @param {{ types?: any, places?: any, publicHolidays?: string }} file
 * @param {Date} [today]
 * @returns {Problem[]}
 */
function placesRules(file, today = new Date()) {
	const types = objectsOf(file.types).map(({ name }) => name);
	const places = objectsOf(file.places);
	return places.flatMap((place, i) =>
		[
			...typeProblems(place, types),
			...coordinateProblems(place),
			...openingProblems(place, file.publicHolidays),
			...refProblems(place, i, places),
			...originProblems(place, today),
		].map((problem) => ({ ...problem, path: `places[${i}].${problem.path}` })),
	);
}

/* gives the places of one type another type; returns how many */
function retype(places, from, to) {
	const ofType = places.filter(({ type }) => type === from);
	for (const place of ofType) place.type = to;
	return ofType.length;
}

export { placesRules, retype };
