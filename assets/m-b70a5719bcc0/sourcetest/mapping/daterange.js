/* mapping/daterange.go: a date or range of dates in running text. */
import { mustRegexp } from '../regexp/regexp.js';
import { trimSpace } from '../strings.js';
import { cleanText } from '../textclean/text.js';
import { daysIn, SHORT_MONTHS } from '../time/calendar.js';
import { pad, wallAt } from '../time/zone.js';
import { GERMAN_MONTHS, inferYear } from './rules.js';

const ISO_DATE = '(\\d{4})-(\\d{2})-(\\d{2})';
const NUMERIC_DATE = '(\\d{1,2})\\.\\s?(\\d{1,2})\\.((?:\\s?\\d{4}|\\d{2})\\b)?';
const NAMED_DATE =
	'(\\d{1,2})\\.?\\s?(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\\b\\.?(?:\\s?(\\d{4})\\b)?';
const BARE_DAY = '(\\d{1,2})\\.';
const RANGE_SEP =
	'(?:,?\\s*(?:um\\s+)?\\d{1,2}[:.]\\d{2}(?:\\s*Uhr)?)?\\s*(?:–|—|-|/|\\bbis(?:\\s+zum)?\\b|\\bto\\b)\\s*(?:(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|mo|di|mi|do|fr|sa|so)\\b\\.?,?\\s*)?';
const FULL_DATE = `(?:${ISO_DATE}|${NUMERIC_DATE}|${NAMED_DATE})`;
// groups: start 1-9 (ISO, numeric, named), 10 bare day, end 11-19
const RANGE_PATTERN = `(?i)\\b(?:${ISO_DATE}|${NUMERIC_DATE}|${NAMED_DATE}|${BARE_DAY})${RANGE_SEP}${FULL_DATE}`;
const SINGLE_PATTERN = `(?i)\\b${FULL_DATE}`;

/* a date as written from the nine groups of FULL_DATE: month and year are
   0 when missing */
function readDate(g) {
	const n = (s) => Number(trimSpace(s || '')) || 0;
	if (g[0]) return { day: n(g[2]), month: n(g[1]), year: n(g[0]) };
	if (g[3]) {
		const year = n(g[5]);
		return { day: n(g[3]), month: n(g[4]), year: trimSpace(g[5] || '').length === 2 ? year + 2000 : year };
	}
	const name = GERMAN_MONTHS[String(g[7] || '').toLowerCase()];
	return { day: n(g[6]), month: SHORT_MONTHS.indexOf(name) + 1, year: n(g[8]) };
}

const validDate = (d, year) => d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysIn(d.month, year);
const before = (a, b) => a.month * 100 + a.day < b.month * 100 + b.day;
const isoDay = (d, year) => `${pad(year, 4)}-${pad(d.month, 2)}-${pad(d.day, 2)}`;

/* the first range in text, else the first single date, as written:
   [start, end], or null */
function writtenRange(text) {
	let g = mustRegexp(RANGE_PATTERN).re.exec(text);
	if (g) {
		const start = g[10] ? { day: Number(g[10]), month: 0, year: 0 } : readDate(g.slice(1, 10));
		return [start, readDate(g.slice(11, 20))];
	}
	g = mustRegexp(SINGLE_PATTERN).re.exec(text);
	if (!g) return null;
	const start = readDate(g.slice(1, 10));
	return [start, Object.assign({}, start)];
}

/* fills in the month and years a range leaves out; false for an end that
   can't be a date */
function completeRange(start, end, ctx) {
	if (!start.month) start.month = end.month;
	if (!end.year) {
		end.year = start.year;
		if (!end.year) {
			if (!validDate(end, 2000)) return false; // a leap year, so 29 February counts
			const wall = { month: end.month, day: end.day, hour: 0, min: 0, sec: 0 };
			end.year = wallAt(inferYear({ wall: wall }, ctx.tz, ctx.now), ctx.tz).year;
		} else if (before(end, start)) {
			end.year++;
		}
	}
	if (!start.year) start.year = before(end, start) ? end.year - 1 : end.year;
	return true;
}

/* mapping.ParseDateRange: the first date range in s, else the first single
   date, as { first, last }, or null */
function parseDateRange(s, ctx) {
	const range = writtenRange(cleanText(s));
	if (!range) return null;
	const [start, end] = range;
	if (!completeRange(start, end, ctx) || !validDate(start, start.year)) return null;
	const first = isoDay(start, start.year);
	// A reversed or impossible end leaves the start alone.
	let last = validDate(end, end.year) ? isoDay(end, end.year) : first;
	if (last < first) last = first;
	return { first: first, last: last };
}

export { parseDateRange, validDate };
