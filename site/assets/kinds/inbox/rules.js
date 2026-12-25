/* openLitfass config: inbox/<name>.json: what the form reports about a
   file. No DOM. */
import { parseDay } from '../../corecheck.js';
import { fileNameProblems } from '../../pagefile.js';
import { RE } from '../../patterns.js';
import { DAY_LIST_NAME } from './fields.js';

/* the venue's coordinates: both or neither, within the range of the globe */
function coordinateProblems(location) {
	const { lat, lng } = location || {};
	if (lat === undefined && lng === undefined) return [];
	if (lat === undefined || lng === undefined) return ['Location: give both latitude and longitude, or neither.'];
	if (Math.abs(lat) > 90 || Math.abs(lng) > 180)
		return ['Location: latitude must be between -90 and 90, longitude between -180 and 180.'];
	return [];
}

/**
 * The price of a paid event from the texts of the three amount fields:
 * advance and door prices win over the amount, as in the core (model.Price).
 *
 * @param {{ amount?: string, advance?: string, door?: string }} texts
 * @returns {{ free: false, amount?: number, advance?: number, door?: number }}
 */
function paidPrice(texts) {
	const num = (v) => (v !== '' && v !== undefined && !Number.isNaN(Number(v)) ? Number(v) : undefined);
	/** @type {{ free: false, amount?: number, advance?: number, door?: number }} */
	const price = { free: false };
	const advance = num(texts.advance);
	const door = num(texts.door);
	if (advance !== undefined) price.advance = advance;
	if (door !== undefined) price.door = door;
	if (advance === undefined && door === undefined) {
		const amount = num(texts.amount);
		if (amount !== undefined) price.amount = amount;
	}
	return price;
}

/* which choice of the price field a loaded price is */
function priceChoice(price) {
	if (price?.free !== false) return 'free';
	return ['amount', 'advance', 'door'].some((k) => typeof price[k] === 'number') ? 'paid' : 'unknown';
}

function nameProblems(stem) {
	const p = fileNameProblems(stem);
	if (/\.example$/i.test(stem)) p.push('Files ending in .example.json are not read.');
	return p;
}

function whenProblems(obj) {
	const p = [];
	if (!obj.title) p.push('The title is required.');
	if (!obj.repeat && !obj.date) p.push('Give a date, or fill in “Recurring event”.');
	if (obj.date && !RE.date.test(obj.date)) p.push('The date must be YYYY-MM-DD.');
	['startTime', 'endTime'].forEach((key) => {
		if (obj[key] && !RE.time.test(obj[key])) p.push(`${key} must be HH:MM.`);
	});
	if (obj.endTime && !obj.startTime) p.push('An end time needs a start time.');
	return p;
}

/* a paid price; `amountText` is what the amount field holds */
function paidProblems(pr, amountText) {
	const p = [];
	const labelled = pr.advance !== undefined || pr.door !== undefined;
	if (pr.amount === undefined && !labelled) p.push('Enter the amount, an advance or a door price, or choose “unknown”.');
	if (labelled && amountText !== '')
		p.push('Price: the amount is ignored next to advance or door prices. Clear one of them.');
	if (pr.advance > 0 && pr.door === 0)
		p.push('Price: a door price of 0 next to an advance price counts as “not given”; leave it empty.');
	return p;
}

/* the period of a recurring event */
function periodProblems(r) {
	const p = [];
	const form = (value) => RE.date.test(value) || RE.monthDay.test(value);
	if (r.weekdays && !r.from) p.push('Weekdays need From.');
	if (!r.weekdays && !r.dates && (r.from || r.until)) p.push('From and Until only apply to weekdays.');
	if (r.from && !form(r.from)) p.push('From must be YYYY-MM-DD or MM-DD.');
	if (r.until && !form(r.until)) p.push('Until must be YYYY-MM-DD or MM-DD.');
	if (r.from && r.until && RE.monthDay.test(r.from) !== RE.monthDay.test(r.until))
		p.push('From and Until must use the same form (both dates, or both month and day).');
	if (r.from && RE.monthDay.test(r.from) && !r.until) p.push('A season (MM-DD) needs Until.');
	return p;
}

/* the additional and excepted days; `lists` are the known day lists, null
   if unknown */
function dayProblems(r, lists) {
	const p = [];
	(r.dates || []).concat(r.except || []).forEach((day) => {
		if (parseDay(day)) return;
		if (!DAY_LIST_NAME.test(day)) p.push(`“${day}” is not a day (YYYY-MM-DD, MM-DD, *-DD, easter±N or a day list).`);
		else if (lists && lists.names.indexOf(day) < 0)
			p.push(`“${day}” is neither a day nor a list in ${lists.from}; the inbox would fail.`);
	});
	return p;
}

function repeatProblems(obj, lists) {
	const r = obj.repeat;
	if (!r) return [];
	const p = obj.date ? ['With “Recurring event” filled in, leave the date empty; it is ignored.'] : [];
	p.push(...periodProblems(r), ...dayProblems(r, lists));
	if (!r.weekdays && !r.dates) p.push('A recurring event needs weekdays or additional dates.');
	return p;
}

/**
 * What is wrong with an inbox event, as sentences for the user, apart from
 * its references to categories and places (inboxRefs).
 *
 * @param {Record<string, any>} obj the event
 * @param {{ stem: string, price: string, amount: string }} form what the form holds beside the event: the file name without ".json", the price choice, the text of the amount field
 * @param {{ names: string[], from: string } | null} lists the known day lists, null if unknown
 * @returns {string[]}
 */
function inboxProblems(obj, form, lists) {
	const paid = obj.price && obj.price.free === false && form.price === 'paid';
	return [
		...nameProblems(form.stem),
		...whenProblems(obj),
		...coordinateProblems(obj.location),
		...(paid ? paidProblems(obj.price, form.amount) : []),
		...repeatProblems(obj, lists),
	];
}

/* the categories and the place an event names: { catRefs, placeRefs } */
function inboxRefs(obj) {
	const catRefs = obj.category ? [{ where: 'Category', value: obj.category }] : [];
	(obj.categories || []).forEach((name) => catRefs.push({ where: 'Further categories', value: name }));
	return { catRefs: catRefs, placeRefs: obj.place ? [{ where: 'Place', value: obj.place }] : [] };
}

export { coordinateProblems, inboxProblems, inboxRefs, paidPrice, priceChoice };
