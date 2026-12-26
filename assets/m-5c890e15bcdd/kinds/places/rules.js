/* openLitfass config: places.json: what the schema alone cannot say about a
   file. No DOM. */
import { validDate } from '../../days.js';
import { messageOf } from '../../messages.js';
import { hoursProblem, parseHours } from '../../openinghours.js';
import { isBlank } from '../../schema/values.js';
import { t, texts } from '../../texts/t.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
/* the entries of a list of the file, which may hold anything */
const listOf = (value) => (Array.isArray(value) ? value : []);
const objectsOf = (value) => listOf(value).map((one) => (isObject(one) ? one : {}));

/* a problem below a place, in the words the check of a loaded instance uses
   as well */
const said = (path, code, values) => ({
	path,
	text: messageOf('places', { path: `places[0].${path}`, code, values }),
});

/* the day a detail was checked: a real date, at most one day after `today`,
   as in the core; '' if it is */
function checkedCode(checked, today) {
	if (!validDate(checked)) return 'checked-date';
	const [year, month, day] = checked.split('-').map(Number);
	const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
	return new Date(year, month - 1, day) > limit ? 'checked-future' : '';
}

/* what is wrong with the source of one detail */
function sourceProblems(place, key, today) {
	const label = `places.places.*.origin.key.choice.${key}`;
	const at = (field, code, values) => ({ ...said(`origin.${key}.${field}`, code, values), blocks: true });
	const checked = place.origin[key]?.checked;
	const late = checked ? checkedCode(String(checked), today) : '';
	const problems = late ? [at('checked', late)] : [];
	if (!Object.hasOwn(texts, label)) return [at('name', 'origin-detail', { value: key }), ...problems];
	if (!isBlank(place[key])) return problems;
	return [at('name', 'origin-empty', { detail: t(label) }), ...problems];
}

const originProblems = (place, today) =>
	Object.keys(isObject(place.origin) ? place.origin : {}).flatMap((key) => sourceProblems(place, key, today));

function typeProblems({ type }, types) {
	if (!type || types.includes(type)) return [];
	// without any type yet, the places may come first
	return [{ ...said('type', 'place-type', { value: type }), blocks: types.length > 0 }];
}

function coordinateProblems({ lat, lon }) {
	if (isBlank(lat) === isBlank(lon)) return [];
	const [path, missing, other] = isBlank(lat) ? ['lat', 'Latitude', 'Longitude'] : ['lon', 'Longitude', 'Latitude'];
	return [{ path, text: `Enter “${missing}”, or clear “${other}”.` }];
}

function openingProblems({ hours }, publicHolidays) {
	if (typeof hours !== 'string' || !hours.trim()) return [];
	const wrong = hoursProblem(hours);
	if (wrong) return [said('hours', 'hours', { reason: wrong })];
	if (publicHolidays || !parseHours(hours).ph) return [];
	return [said('hours', 'hours-holidays')];
}

/* a ref leads to one place: it is neither an id nor a ref of another one */
function refProblems(place, i, places) {
	return listOf(place.refs).flatMap((ref) => {
		if (ref === place.id) return [{ ...said('refs', 'ref-own'), blocks: true }];
		const other = places.find((one, at) => at !== i && (one.id === ref || (at < i && listOf(one.refs).includes(ref))));
		return other ? [said('refs', 'ref-taken', { value: ref, id: other.id })] : [];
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
