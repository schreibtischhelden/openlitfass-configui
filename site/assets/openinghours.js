/* openLitfass config: an opening_hours text, read as the core does
   (internal/openinghours). Only what the core supports is accepted. Pure
   functions, no DOM. */

class HoursError extends Error {}
const fail = (text) => {
	throw new HoursError(text);
};

const MONTHS = new Map(
	['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].map((name, i) => [name, i + 1]),
);
const WEEKDAYS = new Map(['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].map((name, i) => [name, i]));
const MONTH_DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const UNSUPPORTED = new Map([
	['sh', 'school holidays (SH) are not supported'],
	['sunrise', 'sunrise and sunset are not supported'],
	['sunset', 'sunrise and sunset are not supported'],
	['dawn', 'dawn and dusk are not supported'],
	['dusk', 'dawn and dusk are not supported'],
	['week', 'week numbers are not supported'],
	['easter', 'easter is not supported'],
]);
const MAX_HOURS_BYTES = 2000;

const q = (s) => `“${s}”`;

/* ---------- tokens ---------- */

/* Each reader takes the characters and a start and returns the token and
   the index after it. */

const DASHES = ['-', '–', '—'];
const isDigit = (c) => c >= '0' && c <= '9';
const isLetter = (c) => /\p{L}/u.test(c);
const isSpace = (c) => /\s/.test(c) || c === '\u0085';

function endOf(chars, start, test) {
	let end = start;
	while (end < chars.length && test(chars[end])) end++;
	return end;
}

function commentToken(chars, i) {
	const end = chars.indexOf('"', i + 1);
	if (end < 0) fail('comment without closing quote');
	return { token: { kind: 'comment', text: chars.slice(i + 1, end).join('') }, end: end + 1 };
}

function wordToken(chars, i) {
	const end = endOf(chars, i, isLetter);
	return { token: { kind: 'word', text: chars.slice(i, end).join('') }, end: end };
}

/* hh:mm; colon is the index of the ":" */
function timeToken(chars, i, colon) {
	const end = endOf(chars, colon + 1, isDigit);
	const hours = chars.slice(i, colon).join('');
	const h = Number(hours);
	const m = Number(chars.slice(colon + 1, end).join('') || '0');
	const shown = chars.slice(i, end).join('');
	if (hours.length > 2 || end - colon - 1 !== 2 || h > 24 || m > 59 || (h === 24 && m !== 0))
		fail(`${q(shown)} is not a time`);
	return { token: { kind: 'time', text: shown, n: h * 60 + m }, end: end };
}

/* a number, a time or "24/7" */
function numberToken(chars, i) {
	const end = endOf(chars, i, isDigit);
	const num = chars.slice(i, end).join('');
	if (num === '24' && end + 1 < chars.length && chars[end] === '/' && chars[end + 1] === '7')
		return { token: { kind: '24/7', text: '24/7' }, end: end + 2 };
	if (end < chars.length && chars[end] === ':') return timeToken(chars, i, end);
	if (num.length > 4) fail(`${q(num)} is too long a number`);
	return { token: { kind: 'num', text: num, n: Number(num) }, end: end };
}

function tokenAt(chars, i) {
	const c = chars[i];
	if (c === '"') return commentToken(chars, i);
	if (DASHES.includes(c)) return { token: { kind: 'dash', text: '-' }, end: i + 1 };
	if (c === ',') return { token: { kind: 'comma', text: ',' }, end: i + 1 };
	if (isLetter(c)) return wordToken(chars, i);
	if (isDigit(c)) return numberToken(chars, i);
	return { token: { kind: 'other', text: c }, end: i + 1 };
}

function tokenize(text) {
	const out = [];
	const chars = Array.from(text);
	for (let i = 0; i < chars.length; ) {
		if (isSpace(chars[i])) {
			i++;
			continue;
		}
		const { token, end } = tokenAt(chars, i);
		out.push(token);
		i = end;
	}
	return out;
}

/* ---------- reading the tokens of one part ---------- */

function cursorOn(tokens) {
	let pos = 0;
	const peek = () => (pos < tokens.length ? tokens[pos] : null);
	const next = () => (pos < tokens.length ? tokens[pos++] : null);
	const isWord = (names) => {
		const t = peek();
		return !!t && t.kind === 'word' && names.has(t.text.toLowerCase());
	};
	const isPH = () => {
		const t = peek();
		return !!t && t.kind === 'word' && t.text.toLowerCase() === 'ph';
	};
	/* consumes a "," that continues a list: one before a token that
	   follows() accepts */
	const listGoesOn = (follows) => {
		if (peek()?.kind !== 'comma' || pos + 1 >= tokens.length || !follows(tokens[pos + 1])) return false;
		pos++;
		return true;
	};
	return { peek, next, isWord, isPH, listGoesOn };
}

function unexpected(t) {
	const what = UNSUPPORTED.get(t.text.toLowerCase());
	if (what) fail(what);
	if (t.text === '[') fail('the n-th weekday of a month (Su[1]) is not supported');
	if (t.text === '+') fail('open ends (+) are not supported');
	fail(`unexpected ${q(t.text)}`);
}

const isMonthName = (t) => t.kind === 'word' && MONTHS.has(t.text.toLowerCase());
const isDayName = (t) => t.kind === 'word' && (WEEKDAYS.has(t.text.toLowerCase()) || t.text.toLowerCase() === 'ph');
const isTime = (t) => t.kind === 'time';

/* ---------- dates: "Apr-Oct", "2026 Dec 24-2027 Jan 06" ---------- */

const month = (cursor) => MONTHS.get(cursor.next().text.toLowerCase());

/* an optional day of the month; null if there is none */
function dayOf(cursor, m) {
	const t = cursor.peek();
	if (t?.kind !== 'num' || t.text.length > 2) return null;
	cursor.next();
	if (t.n < 1 || t.n > MONTH_DAYS[m]) fail(`month ${m} has no day ${t.n}`);
	return t.n;
}

/* what follows the "-" of a range that starts in year (0: none) at day d1
   of month m1: the end as month * 100 + day, and its year */
function rangeEnd(cursor, year, m1, d1) {
	const t = cursor.peek();
	const yearFirst = !!t && t.kind === 'num' && t.text.length === 4;
	let endYear = year;
	if (yearFirst) {
		if (year === 0 || (t.n !== year && t.n !== year + 1)) fail('year ranges are not supported');
		endYear = t.n;
		cursor.next();
		if (!cursor.isWord(MONTHS)) fail(`month expected after ${t.n}`);
	}
	if (yearFirst || cursor.isWord(MONTHS)) {
		const m2 = month(cursor);
		const d2 = dayOf(cursor, m2);
		return { to: m2 * 100 + (d2 === null ? MONTH_DAYS[m2] : d2), endYear: endYear };
	}
	if (t?.kind !== 'num' || d1 === null) fail('month or day expected after "-"');
	const d2 = dayOf(cursor, m1) || 0;
	if (d2 < d1) fail(`day range ${d1}-${d2} runs backwards`);
	return { to: m1 * 100 + d2, endYear: endYear };
}

function dateRange(cursor, year) {
	if (!cursor.isWord(MONTHS)) fail('month expected');
	const m1 = month(cursor);
	const d1 = dayOf(cursor, m1);
	const from = m1 * 100 + Math.max(d1 || 0, 1);
	let end = { to: d1 !== null ? from : m1 * 100 + MONTH_DAYS[m1], endYear: year };
	if (cursor.peek()?.kind === 'dash') {
		cursor.next();
		end = rangeEnd(cursor, year, m1, d1);
	}
	if (year !== 0 && end.endYear > year !== end.to < from) fail('year ranges are not supported');
}

function dateList(cursor, year) {
	do dateRange(cursor, year);
	while (cursor.listGoesOn(isMonthName));
}

/* the optional dates at the start of a rule; true if there are some */
function dateSelector(cursor) {
	const t = cursor.peek();
	if (t && t.kind === 'num' && t.text.length === 4) {
		const year = cursor.next().n;
		if (!cursor.isWord(MONTHS)) fail('a year must be followed by a month');
		dateList(cursor, year);
		return true;
	}
	if (!cursor.isWord(MONTHS)) return false;
	dateList(cursor, 0);
	return true;
}

/* ---------- weekdays and public holidays ---------- */

/* a weekday or a range of them, added to seen */
function weekdayRange(cursor, seen) {
	const d1 = WEEKDAYS.get(cursor.next().text.toLowerCase());
	let d2 = d1;
	if (cursor.peek()?.kind === 'dash') {
		cursor.next();
		if (!cursor.isWord(WEEKDAYS)) fail('weekday expected after "-"');
		d2 = WEEKDAYS.get(cursor.next().text.toLowerCase());
	}
	for (let d = d1; ; d = (d + 1) % 7) {
		seen.add(d);
		if (d === d2) break;
	}
}

/* returns the number of weekdays the rule keeps (all seven without PH
   count as none, as in the core) and whether it names PH */
function weekdays(cursor) {
	const seen = new Set();
	let ph = false;
	do {
		if (cursor.isPH()) {
			cursor.next();
			ph = true;
		} else if (cursor.isWord(WEEKDAYS)) {
			weekdayRange(cursor, seen);
		} else {
			fail('weekday expected');
		}
	} while (cursor.listGoesOn(isDayName));
	return { days: seen.size === 7 && !ph ? 0 : seen.size, ph: ph };
}

/* ---------- times ---------- */

function timeSpan(cursor) {
	const t = cursor.next();
	if (t?.kind !== 'time') fail('time expected');
	const d = cursor.next();
	if (d?.kind !== 'dash') {
		if (d && d.text === '+') fail('open ends (+) are not supported');
		fail(`time span expected after ${t.text}`);
	}
	const e = cursor.next();
	if (e?.kind !== 'time') {
		if (e) unexpected(e);
		fail('end time expected');
	}
	if (t.n === 1440) fail('a span cannot start at 24:00');
	if (cursor.peek()?.text === '+') fail('open ends (+) are not supported');
}

/* the optional times of a rule; true if there are some */
function timeSelector(cursor) {
	const t = cursor.peek();
	if (t?.kind === '24/7') {
		cursor.next();
		return true;
	}
	if (t?.kind !== 'time') return false;
	do timeSpan(cursor);
	while (cursor.listGoesOn(isTime));
	return true;
}

/* ---------- rules ---------- */

/* "open", "off", "closed", "unknown" and a comment at the end of a rule */
function modifier(cursor, timed) {
	let off = false;
	let unknown = false;
	const t = cursor.peek();
	const word = t?.kind === 'word' ? t.text.toLowerCase() : '';
	if (word === 'open') cursor.next();
	else if (word === 'off' || word === 'closed') {
		cursor.next();
		off = true;
	} else if (word === 'unknown') {
		cursor.next();
		unknown = true;
	}
	let comment = '';
	if (cursor.peek()?.kind === 'comment') {
		comment = cursor.next().text.trim();
		if (!timed && !off) unknown = true;
	}
	return { off: off, unknown: unknown, comment: comment };
}

/* one rule; more: a "," starts an additional one */
function rule(cursor) {
	const hasDates = dateSelector(cursor);
	const on = cursor.isWord(WEEKDAYS) || cursor.isPH() ? weekdays(cursor) : { days: 0, ph: false };
	const timed = timeSelector(cursor);
	const { off, unknown, comment } = modifier(cursor, timed);
	const t = cursor.peek();
	if (!t) {
		if (!hasDates && !on.days && !on.ph && !timed && !off && !unknown && comment === '') fail('empty rule');
		return { more: false, ph: on.ph };
	}
	if (t.kind !== 'comma' || !(timed || off || unknown)) unexpected(t);
	cursor.next();
	if (!cursor.peek()) fail('nothing after ","');
	return { more: true, ph: on.ph };
}

/* the rules of one ";"-separated part; true if one of them names PH */
function parseHoursPart(tokens) {
	const cursor = cursorOn(tokens);
	let ph = false;
	let last;
	do {
		last = rule(cursor);
		ph = ph || last.ph;
	} while (last.more);
	return ph;
}

/* the parts between the ";" that are not inside a comment */
function parts(text) {
	const out = [];
	let quoted = false;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		if (text[i] === '"') quoted = !quoted;
		else if (text[i] === ';' && !quoted) {
			out.push(text.slice(start, i));
			start = i + 1;
		}
	}
	out.push(text.slice(start));
	return out;
}

/* Parses an opening_hours text as the core does. Returns { ph }, whether
   a rule names public holidays; throws a HoursError the core would
   report. */
function parseHours(text) {
	if (new TextEncoder().encode(text).length > MAX_HOURS_BYTES) fail(`longer than ${MAX_HOURS_BYTES} characters`);
	if (text.indexOf('||') >= 0) fail('fallback rules (||) are not supported');
	let ph = false;
	let rules = 0;
	parts(text).forEach((part) => {
		if (!part.trim()) return;
		try {
			if (parseHoursPart(tokenize(part))) ph = true;
		} catch (e) {
			if (e instanceof HoursError) fail(`${q(part.trim())}: ${e.message}`);
			throw e;
		}
		rules++;
	});
	if (!rules) fail('no rules');
	return { ph: ph };
}

/**
 * Why the core cannot read an opening_hours text, '' if it can.
 *
 * @param {string} text
 */
function hoursProblem(text) {
	try {
		parseHours(text);
		return '';
	} catch (e) {
		if (e instanceof HoursError) return e.message;
		throw e;
	}
}

export { HoursError, hoursProblem, parseHours };
