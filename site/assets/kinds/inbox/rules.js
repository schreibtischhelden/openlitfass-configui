/* openLitfass config: inbox/<name>.json: what the schema alone cannot say
   about a file. No DOM. */
import { parseDay } from '../../days.js';
import { missingRefs } from '../../missingrefs.js';
import { fileNameProblems } from '../../pagefile.js';
import { RE } from '../../patterns.js';
import { fileStem } from '../../strings.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */
/** @typedef {{ names: string[], from: string } | null} Known Names of the instance and where they are from, null if unknown. */

const DAY_LIST_NAME = /^[a-zäöüß][\wäöüß-]*$/i;

/* a value of another type is left to the check of the core */
const listOf = (value) => (Array.isArray(value) ? value : []);

/** @param {string} path @returns {(text: string) => Problem} */
const at = (path) => (text) => ({ path, text });

/* the form checks the characters of the name */
function nameProblems(name) {
	const stem = fileStem(name);
	if (/\.example$/i.test(stem))
		return ['Choose a “File name” that does not end in “.example”: such files are not read.'];
	return name && !stem ? fileNameProblems(stem) : [];
}

/** @param {Record<string, any>} file @returns {Problem[]} */
function whenProblems({ date, startTime, endTime, repeat }) {
	const p = [];
	if (!repeat && !date) p.push({ path: 'date', text: 'Enter “Date”, or fill in “Recurring event”.' });
	if (repeat && date) p.push({ path: 'date', text: 'Clear “Date”: it is ignored for a recurring event.' });
	if (endTime && !startTime) p.push({ path: 'endTime', text: 'Enter “Start time”, or clear “End time”.' });
	return p;
}

/** @returns {Problem[]} */
function coordinateProblems(location) {
	const { lat, lng } = location ?? {};
	if ((lat === undefined) === (lng === undefined)) return [];
	return [
		{
			path: `location.${lat === undefined ? 'lat' : 'lng'}`,
			text: 'Enter both “Location latitude” and “Location longitude”, or clear both.',
			group: true,
		},
	];
}

/**
 * Prices the core reads in another way than they look (model.Price).
 *
 * @returns {Problem[]}
 */
function priceProblems(price) {
	if (price === null)
		return [{ path: 'price', text: 'Choose “unknown” or “paid”: the file has null here, which means unknown.' }];
	const { free, amount, advance, door } = price || {};
	if (free) return [];
	const p = [];
	if (amount !== undefined && (advance !== undefined || door !== undefined))
		p.push({
			path: 'price.amount',
			text: 'Clear “Amount in euros”, or the advance and door prices: the amount is ignored next to them.',
		});
	if (advance > 0 && door === 0)
		p.push({
			path: 'price.door',
			text: 'Clear “Door in euros”: next to an advance price, 0 counts as not given.',
		});
	return p;
}

/* the period of the weekdays */
function periodProblems({ weekdays, from, until }) {
	if (!listOf(weekdays).length) return [];
	if (!from) return [{ path: 'repeat.from', text: 'Enter “From”: the weekdays need a start.' }];
	const isSeason = RE.monthDay.test(from);
	if (!until) return isSeason ? [{ path: 'repeat.until', text: 'Enter “Until”: a season (MM-DD) needs an end.' }] : [];
	if (isSeason !== RE.monthDay.test(until))
		return [
			{
				path: 'repeat.until',
				text: 'Enter “From” and “Until” in the same form: both as dates, or both as month and day.',
			},
		];
	// a season may go across the turn of the year
	return !isSeason && until < from
		? [{ path: 'repeat.until', text: 'Enter an “Until” that is not before “From”.' }]
		: [];
}

/** @param {string} day @param {Known} lists */
function dayProblem(day, lists) {
	if (parseDay(day)) return '';
	if (!DAY_LIST_NAME.test(day)) return `“${day}” is not a day (YYYY-MM-DD, MM-DD, *-DD, easter±N or a day list).`;
	if (!lists || lists.names.includes(day)) return '';
	return `“${day}” is neither a day nor a list in ${lists.from}; the inbox would fail.`;
}

/** @param {any} repeat @param {Known} lists @returns {Problem[]} */
function repeatProblems(repeat, lists) {
	if (!repeat) return [];
	const days = ['dates', 'except'].flatMap((key) =>
		listOf(repeat[key]).map((day, i) => ({ path: `repeat.${key}[${i}]`, text: dayProblem(day, lists) })),
	);
	const isEmpty = !listOf(repeat.weekdays).length && !listOf(repeat.dates).length;
	return [
		...(isEmpty
			? [{ path: 'repeat.weekdays', text: 'Choose “Weekdays” or enter “Additional dates”.', group: true }]
			: []),
		...periodProblems(repeat),
		...days.filter(({ text }) => text),
	];
}

/** @param {any} file @param {{ categories: Known, places: Known }} known @returns {Problem[]} */
function refProblems({ category, categories, place }, known) {
	const refs = [
		{ path: 'category', where: 'Category', value: category },
		...listOf(categories).map((value, i) => ({ path: `categories[${i}]`, where: 'Further categories', value })),
	].filter(({ value }) => value);
	// without known categories there is one note, not one per name
	const checked = known.categories ? refs : refs.slice(0, 1);
	return [
		...checked.flatMap((ref) => missingRefs([ref], [], known.categories, null).map(at(ref.path))),
		...(place ? missingRefs([], [{ where: 'Place', value: place }], null, known.places).map(at('place')) : []),
	];
}

/**
 * What is wrong with an event beyond its single fields.
 *
 * @param {Record<string, any>} file
 * @param {{ file_name?: string }} extras
 * @param {{ dayLists: Known, categories: Known, places: Known }} known
 * @returns {Problem[]}
 */
function inboxRules(file, extras, known) {
	return [
		...nameProblems(extras.file_name).map(at('file_name')),
		...whenProblems(file),
		...coordinateProblems(file.location),
		...priceProblems(file.price),
		...repeatProblems(file.repeat, known.dayLists),
		...refProblems(file, known),
	];
}

export { inboxRules };
