/* Go's time/format.go: parsing a value by a layout. */
import { DAYS_BEFORE, daysIn, isLeap } from './calendar.js';
import { nextStdChunk } from './chunk.js';
import { FIELDS } from './fields.js';
import { skip } from './scan.js';

/* reads the value element by element into p; an error message or '' */
function readElements(p, layout) {
	for (;;) {
		const before = layout;
		const chunk = nextStdChunk(layout);
		const rest = skip(p.value, chunk.prefix);
		if (rest === null) return `cannot parse “${p.value}” as “${chunk.prefix}”`;
		p.value = rest;
		if (chunk.std === 0) return rest.length ? `extra text: “${rest}”` : '';
		layout = chunk.suffix;
		const bad = FIELDS[chunk.std](p, chunk);
		if (bad) return `${bad} out of range`;
		if (bad === null) {
			const element = before.slice(chunk.prefix.length, before.length - chunk.suffix.length);
			return `cannot parse “${rest}” as “${element}”`;
		}
	}
}

/* month and day from the day of the year; an error message or '' */
function fromYearDay(p) {
	let yday = p.yday;
	let d = 0;
	let m = 0;
	if (isLeap(p.year)) {
		if (yday === 31 + 29) {
			m = 2;
			d = 29;
		} else if (yday > 31 + 29) {
			yday--;
		}
	}
	if (yday < 1 || yday > 365) return 'day-of-year out of range';
	if (m === 0) {
		m = Math.floor((yday - 1) / 31) + 1;
		if (DAYS_BEFORE[m] < yday) m++;
		d = yday - DAYS_BEFORE[m - 1];
	}
	if (p.month >= 0 && p.month !== m) return 'day-of-year does not match month';
	p.month = m;
	if (p.day >= 0 && p.day !== d) return 'day-of-year does not match day';
	p.day = d;
	return '';
}

/* AM/PM and the date, once everything is read; an error message or '' */
function complete(p) {
	if (p.pmSet && p.hour < 12) p.hour += 12;
	else if (p.amSet && p.hour === 12) p.hour = 0;
	if (p.yday >= 0) {
		const msg = fromYearDay(p);
		if (msg) return msg;
	} else {
		if (p.month < 0) p.month = 1;
		if (p.day < 0) p.day = 1;
	}
	return p.day < 1 || p.day > daysIn(p.month, p.year) ? 'day out of range' : '';
}

/* time.parse: the wall clock fields and the zone the value names, or
   { error } */
function parseLayout(layout, value) {
	const p = {
		value: value,
		amSet: false,
		pmSet: false,
		year: 0,
		month: -1,
		day: -1,
		yday: -1,
		hour: 0,
		min: 0,
		sec: 0,
		nsec: 0,
		zone: null,
	};
	const msg = readElements(p, layout) || complete(p);
	if (msg) return { error: `parsing time “${value}” as “${layout}”: ${msg}` };
	const { year, month, day, hour, min, sec, nsec, zone } = p;
	return { wall: { year, month, day, hour, min, sec, nsec }, zone };
}

export { parseLayout };
