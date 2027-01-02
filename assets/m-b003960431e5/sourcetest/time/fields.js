/* Go's time/format.go: how parse reads one element of a layout.

   Each reader takes the parse state p (value: what is left to read) and the
   chunk of the layout, stores what it read in p and returns '', the name of
   the field that is out of range, or null when the value can't be read. */
import { LONG_DAYS, LONG_MONTHS, SHORT_DAYS, SHORT_MONTHS } from './calendar.js';
import { isDigitAt, nextStdChunk, S } from './chunk.js';
import { atoi, getnum, getnum3, lookupName, parseNanoseconds, parseTimeZone } from './scan.js';

/* a number of one or two digits into p[key]; limit: the first value too large */
function number(p, key, fixed, limit, what) {
	const r = getnum(p.value, fixed);
	if (!r) return null;
	[p[key], p.value] = r;
	return p[key] >= limit ? what : '';
}

function year(p) {
	if (p.value.length < 2) return null;
	const y = atoi(p.value.slice(0, 2));
	p.value = p.value.slice(2);
	if (y === null) return null;
	p.year = y + (y >= 69 ? 1900 : 2000);
	return '';
}

function longYear(p) {
	if (p.value.length < 4 || !isDigitAt(p.value, 0)) return null;
	p.year = atoi(p.value.slice(0, 4));
	p.value = p.value.slice(4);
	return p.year === null ? null : '';
}

function monthName(p, chunk) {
	const r = lookupName(chunk.std === S.month ? SHORT_MONTHS : LONG_MONTHS, p.value);
	if (!r) return null;
	p.month = r[0] + 1;
	p.value = r[1];
	return '';
}

function numMonth(p, chunk) {
	const range = number(p, 'month', chunk.std === S.zeroMonth, 13, 'month');
	return range === '' && p.month <= 0 ? 'month' : range;
}

function weekDay(p, chunk) {
	const r = lookupName(chunk.std === S.weekDay ? SHORT_DAYS : LONG_DAYS, p.value);
	if (!r) return null;
	p.value = r[1];
	return '';
}

function day(p, chunk) {
	if (chunk.std === S.underDay && p.value[0] === ' ') p.value = p.value.slice(1);
	return number(p, 'day', chunk.std === S.zeroDay, Infinity, '');
}

function yearDay(p, chunk) {
	for (let k = 0; k < 2; k++) if (chunk.std === S.underYearDay && p.value[0] === ' ') p.value = p.value.slice(1);
	const r = getnum3(p.value, chunk.std === S.zeroYearDay);
	if (!r) return null;
	[p.yday, p.value] = r;
	return '';
}

const hour = (p) => number(p, 'hour', false, 24, 'hour');
const hour12 = (p, chunk) => number(p, 'hour', chunk.std === S.zeroHour12, 13, 'hour');
const minute = (p, chunk) => number(p, 'min', chunk.std === S.zeroMinute, 60, 'minute');

/* seconds, with a fraction the layout doesn't name */
function second(p, chunk) {
	const range = number(p, 'sec', chunk.std === S.zeroSecond, 60, 'second');
	if (range !== '') return range;
	const v = p.value;
	if (v.length < 2 || (v[0] !== '.' && v[0] !== ',') || !isDigitAt(v, 1)) return '';
	const next = nextStdChunk(chunk.suffix).std;
	if (next === S.fracSecond0 || next === S.fracSecond9) return '';
	let k = 2;
	while (k < v.length && isDigitAt(v, k)) k++;
	p.nsec = parseNanoseconds(v, k);
	p.value = v.slice(k);
	return p.nsec === null ? null : '';
}

function ampm(p, chunk) {
	if (p.value.length < 2) return null;
	const text = p.value.slice(0, 2);
	p.value = p.value.slice(2);
	if (text === (chunk.std === S.PM ? 'PM' : 'pm')) p.pmSet = true;
	else if (text === (chunk.std === S.PM ? 'AM' : 'am')) p.amSet = true;
	else return null;
	return '';
}

/* The shapes of numeric offsets: the length, where the colons are and
   where hours, minutes and seconds start (-1: none). */
const HH_MM = { length: 6, colons: [3], at: [1, 4, -1] };
const HH = { length: 3, colons: [], at: [1, -1, -1] };
const HH_MM_SS = { length: 9, colons: [3, 6], at: [1, 4, 7] };
const HHMMSS = { length: 7, colons: [], at: [1, 3, 5] };
const HHMM = { length: 5, colons: [], at: [1, 3, -1] };
const OFFSET_SHAPES = {
	[S.iso8601ColonTZ]: HH_MM,
	[S.numColonTZ]: HH_MM,
	[S.iso8601ShortTZ]: HH,
	[S.numShortTZ]: HH,
	[S.iso8601ColonSecondsTZ]: HH_MM_SS,
	[S.numColonSecondsTZ]: HH_MM_SS,
	[S.iso8601SecondsTZ]: HHMMSS,
	[S.numSecondsTz]: HHMMSS,
	[S.iso8601TZ]: HHMM,
	[S.numTZ]: HHMM,
};

/* -07:00, Z0700 and the like */
function offset(p, chunk) {
	const std = chunk.std;
	if (std >= S.iso8601TZ && std <= S.iso8601ColonSecondsTZ && p.value[0] === 'Z') {
		p.value = p.value.slice(1);
		p.zone = { utc: true };
		return '';
	}
	const shape = OFFSET_SHAPES[std];
	const v = p.value;
	if (v.length < shape.length || shape.colons.some((k) => v[k] !== ':')) return null;
	p.value = v.slice(shape.length);
	const [h, m, s] = shape.at.map((k) => getnum(k < 0 ? '00' : v.slice(k, k + 2), true));
	if (!h || !m || !s) return null;
	let range = '';
	if (h[0] > 24) range = 'time zone offset hour';
	if (m[0] > 60) range = 'time zone offset minute';
	if (s[0] > 60) range = 'time zone offset second';
	const seconds = (h[0] * 60 + m[0]) * 60 + s[0];
	if (v[0] !== '-' && v[0] !== '+') return range || null;
	p.zone = { offset: v[0] === '-' ? -seconds : seconds };
	return range;
}

/* a zone abbreviation, MST */
function zoneName(p) {
	if (p.value.startsWith('UTC')) {
		p.zone = { utc: true };
		p.value = p.value.slice(3);
		return '';
	}
	const len = parseTimeZone(p.value);
	if (!len) return null;
	p.zone = { name: p.value.slice(0, len) };
	p.value = p.value.slice(len);
	return '';
}

/* ".000": exactly as many digits as the layout has */
function fraction0(p, chunk) {
	const ndigit = 1 + chunk.digits;
	if (p.value.length < ndigit) return null;
	p.nsec = parseNanoseconds(p.value, ndigit);
	p.value = p.value.slice(ndigit);
	return p.nsec === null ? null : '';
}

/* ".999": the digits may be missing */
function fraction9(p) {
	const v = p.value;
	if (v.length < 2 || (v[0] !== '.' && v[0] !== ',') || !isDigitAt(v, 1)) return '';
	let k = 0;
	while (k + 1 < v.length && isDigitAt(v, k + 1)) k++;
	p.nsec = parseNanoseconds(v, 1 + k);
	p.value = v.slice(1 + k);
	return p.nsec === null ? null : '';
}

const FIELDS = {
	[S.year]: year,
	[S.longYear]: longYear,
	[S.month]: monthName,
	[S.longMonth]: monthName,
	[S.numMonth]: numMonth,
	[S.zeroMonth]: numMonth,
	[S.weekDay]: weekDay,
	[S.longWeekDay]: weekDay,
	[S.day]: day,
	[S.underDay]: day,
	[S.zeroDay]: day,
	[S.underYearDay]: yearDay,
	[S.zeroYearDay]: yearDay,
	[S.hour]: hour,
	[S.hour12]: hour12,
	[S.zeroHour12]: hour12,
	[S.minute]: minute,
	[S.zeroMinute]: minute,
	[S.second]: second,
	[S.zeroSecond]: second,
	[S.PM]: ampm,
	[S.pm]: ampm,
	[S.tz]: zoneName,
	[S.fracSecond0]: fraction0,
	[S.fracSecond9]: fraction9,
	// every numeric offset
	...Object.fromEntries(Object.keys(OFFSET_SHAPES).map((std) => [std, offset])),
};

export { FIELDS };
