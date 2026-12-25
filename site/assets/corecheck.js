/* openLitfass config: what the core refuses in the files of an instance.
   The core reads them strictly: a field it does not know, a value of the
   wrong type or outside its range stops it (instance.json), fails the fetch
   run (categories.json) or the site build (places.json), or makes it skip
   the file (sources/, inbox/). The functions here find these mistakes
   before the files reach an instance. Unknown fields are reported, never
   removed.

   The field names and types come from the core's structs
   (assets/coreschema.js), the rules for values from its loaders; the parity
   tests (tests/corecheck) hold both to the core. Pure functions, no DOM. */
import { CORE_SCHEMA as SCHEMA } from './coreschema.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const str = (v) => (typeof v === 'string' ? v : '');
const arr = (v) => (Array.isArray(v) ? v : []);
const has = (obj, key) => Object.hasOwn(obj, key);
const q = (s) => `“${s}”`;

/* ---------- field names and types (strictjson, encoding/json) ---------- */

const TYPE_NAMES = {
	s: 'a text',
	b: 'true or false',
	i: 'a whole number',
	u: 'a whole number that is not negative',
	f: 'a number',
};

/* the field a JSON key decodes into: the exact name or, as in
   encoding/json, the same name in another case */
function fieldOf(fields, key) {
	if (has(fields, key)) return key;
	const lower = key.toLowerCase();
	return Object.keys(fields).find((name) => name.toLowerCase() === lower) || null;
}

function distance(a, b) {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++)
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return row[b.length];
}

/* the known name a mistyped one most likely stands for, or '' */
function nearest(key, names) {
	const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const want = plain(key);
	const same = names.find((name) => plain(name) === want);
	if (same) return same;
	let best = '';
	let bestDistance = Math.min(3, Math.ceil(want.length / 3) + 1);
	names.forEach((name) => {
		const d = distance(want, plain(name));
		if (d < bestDistance) {
			best = name;
			bestDistance = d;
		}
	});
	return best;
}

const join = (path, key) => (path ? `${path}.${key}` : key);

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
function walk(node, value, path, out) {
	if (value === null || value === undefined || node === '*') return;
	if (typeof node === 'string') {
		const ok =
			node === 's'
				? typeof value === 'string'
				: node === 'b'
					? typeof value === 'boolean'
					: node === 'f'
						? typeof value === 'number'
						: Number.isInteger(value) && (node === 'i' || value >= 0);
		if (!ok) out.push(`${q(path)} must be ${TYPE_NAMES[node]}`);
		return;
	}
	if (node.l) {
		if (!Array.isArray(value)) out.push(`${q(path)} must be a list`);
		else value.forEach((v, i) => walk(node.l, v, `${path}[${i}]`, out));
		return;
	}
	if (node.m) {
		if (!isObject(value)) out.push(`${q(path)} must be an object`);
		else Object.keys(value).forEach((key) => walk(node.m, value[key], join(path, key), out));
		return;
	}
	const fields = node.o || node.c;
	if (!isObject(value)) {
		// a type that decodes itself also takes a short form, e.g. a text
		if (node.o) out.push(`${q(path)} must be an object`);
		return;
	}
	Object.keys(value).forEach((key) => {
		const name = fieldOf(fields, key);
		if (name) {
			walk(fields[name], value[key], join(path, key), out);
			return;
		}
		const near = nearest(key, Object.keys(fields));
		out.push(`unknown field ${q(join(path, key))}${near ? ` (did you mean ${q(near)}?)` : ''}`);
	});
}

/* the fields of obj, a file of the given kind, that the core does not
   know or cannot decode */
function fieldProblems(kind, obj) {
	const out = [];
	if (SCHEMA[kind] && isObject(obj)) walk(SCHEMA[kind], obj, '', out);
	return out;
}

/* ---------- shared value checks ---------- */

function dateOK(year, month, day) {
	if (month < 1 || month > 12 || day < 1) return false;
	const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
	return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/* YYYY-MM-DD, as Go's time.Parse reads it */
function validDate(text) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	return !!m && dateOK(+m[1], +m[2], +m[3]);
}

/* one day pattern as the core reads it (internal/days): YYYY-MM-DD,
   MM-DD, *-DD or easter±N; null if it is none of them */
function parseDay(text) {
	const s = String(text).trim();
	const easter = /^easter(?:([+-]\d+))?$/.exec(s);
	if (easter) return { kind: 'easter', offset: easter[1] ? parseInt(easter[1], 10) : 0 };
	if (s.indexOf('easter') === 0) return null;
	let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
	if (m && dateOK(+m[1], +m[2], +m[3])) return { kind: 'once', year: +m[1], month: +m[2], day: +m[3] };
	m = /^\*-(\d{2})$/.exec(s);
	if (m && +m[1] >= 1 && +m[1] <= 31) return { kind: 'monthly', day: +m[1] };
	// 2000 is a leap year, so 02-29 is accepted
	m = /^(\d{2})-(\d{2})$/.exec(s);
	if (m && dateOK(2000, +m[1], +m[2])) return { kind: 'yearly', month: +m[1], day: +m[2] };
	return null;
}

/* an http(s) address with a host and without user information
   (textclean.SafeURL) */
function safeURL(raw) {
	const s = String(raw).trim();
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what the check refuses
	if (!s || /[\s\u0000-\u001f\u007f-\u009f]/.test(s)) return false;
	const m = /^https?:\/\/([^/?#]*)/i.exec(s);
	if (!m?.[1] || m[1].indexOf('@') >= 0) return false;
	try {
		return !!new URL(s).hostname;
	} catch {
		return false;
	}
}

function validTimeZone(name) {
	if (!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(name)) return false;
	try {
		new Intl.DateTimeFormat('en', { timeZone: name });
		return true;
	} catch {
		return false;
	}
}

/* ---------- opening hours (internal/openinghours) ---------- */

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

const isDigit = (c) => c >= '0' && c <= '9';
const isLetter = (c) => /\p{L}/u.test(c);

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
function tokenize(text) {
	const out = [];
	const r = Array.from(text);
	for (let i = 0; i < r.length; ) {
		const c = r[i];
		if (/\s/.test(c) || c === '\u0085') {
			i++;
		} else if (c === '"') {
			let j = i + 1;
			while (j < r.length && r[j] !== '"') j++;
			if (j === r.length) fail('comment without closing quote');
			out.push({ kind: 'comment', text: r.slice(i + 1, j).join('') });
			i = j + 1;
		} else if (c === '-' || c === '–' || c === '—') {
			out.push({ kind: 'dash', text: '-' });
			i++;
		} else if (c === ',') {
			out.push({ kind: 'comma', text: ',' });
			i++;
		} else if (isLetter(c)) {
			let j = i;
			while (j < r.length && isLetter(r[j])) j++;
			out.push({ kind: 'word', text: r.slice(i, j).join('') });
			i = j;
		} else if (isDigit(c)) {
			let j = i;
			while (j < r.length && isDigit(r[j])) j++;
			const num = r.slice(i, j).join('');
			if (num === '24' && j + 1 < r.length && r[j] === '/' && r[j + 1] === '7') {
				out.push({ kind: '24/7', text: '24/7' });
				i = j + 2;
			} else if (j < r.length && r[j] === ':') {
				let k = j + 1;
				while (k < r.length && isDigit(r[k])) k++;
				const h = Number(num);
				const m = Number(r.slice(j + 1, k).join('') || '0');
				const shown = r.slice(i, k).join('');
				if (num.length > 2 || k - j - 1 !== 2 || h > 24 || m > 59 || (h === 24 && m !== 0))
					fail(`invalid time ${q(shown)}`);
				out.push({ kind: 'time', text: shown, n: h * 60 + m });
				i = k;
			} else {
				if (num.length > 4) fail(`invalid number ${q(num)}`);
				out.push({ kind: 'num', text: num, n: Number(num) });
				i = j;
			}
		} else {
			out.push({ kind: 'other', text: c });
			i++;
		}
	}
	return out;
}

/* the rules of one ";"-separated part; true if one of them names PH */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: shortened in #115
function parseHoursPart(toks) {
	let pos = 0;
	let ph = false;
	const peek = () => (pos < toks.length ? toks[pos] : null);
	const next = () => (pos < toks.length ? toks[pos++] : null);
	const isWord = (names) => {
		const t = peek();
		return !!t && t.kind === 'word' && names.has(t.text.toLowerCase());
	};
	const isPH = () => {
		const t = peek();
		return !!t && t.kind === 'word' && t.text.toLowerCase() === 'ph';
	};
	const unexpected = (t) => {
		const what = UNSUPPORTED.get(t.text.toLowerCase());
		if (what) fail(what);
		if (t.text === '[') fail('the n-th weekday of a month (Su[1]) is not supported');
		if (t.text === '+') fail('open ends (+) are not supported');
		fail(`unexpected ${q(t.text)}`);
	};
	const month = () => MONTHS.get(next().text.toLowerCase());
	/* an optional day of the month; null if there is none */
	const day = (m) => {
		const t = peek();
		if (t?.kind !== 'num' || t.text.length > 2) return null;
		next();
		if (t.n < 1 || t.n > MONTH_DAYS[m]) fail(`invalid day ${t.n} of month ${m}`);
		return t.n;
	};

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
	function dates(year) {
		for (;;) {
			if (!isWord(MONTHS)) fail('month expected');
			const m1 = month();
			const d1 = day(m1);
			const from = m1 * 100 + Math.max(d1 || 0, 1);
			let to = d1 !== null ? from : m1 * 100 + MONTH_DAYS[m1];
			let endYear = year;
			let t = peek();
			if (t && t.kind === 'dash') {
				next();
				t = peek();
				const yearFirst = !!t && t.kind === 'num' && t.text.length === 4;
				if (yearFirst) {
					if (year === 0 || (t.n !== year && t.n !== year + 1)) fail('year ranges are not supported');
					endYear = t.n;
					next();
					if (!isWord(MONTHS)) fail(`month expected after ${t.n}`);
				}
				if (yearFirst || isWord(MONTHS)) {
					const m2 = month();
					const d2 = day(m2);
					to = m2 * 100 + (d2 === null ? MONTH_DAYS[m2] : d2);
				} else if (t && t.kind === 'num' && d1 !== null) {
					const d2 = day(m1) || 0;
					if (d2 < d1) fail(`day range ${d1}-${d2} runs backwards`);
					to = m1 * 100 + d2;
				} else {
					fail('month or day expected after "-"');
				}
			}
			if (year !== 0 && endYear > year !== to < from) fail('year ranges are not supported');
			t = peek();
			const more =
				!!t &&
				t.kind === 'comma' &&
				pos + 1 < toks.length &&
				toks[pos + 1].kind === 'word' &&
				MONTHS.has(toks[pos + 1].text.toLowerCase());
			if (!more) return;
			next();
		}
	}

	/* returns the number of weekdays the rule keeps: all seven without PH
	   count as none, as in the core */
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
	function weekdays() {
		const seen = new Set();
		let rulePH = false;
		for (;;) {
			if (isPH()) {
				next();
				rulePH = true;
			} else if (isWord(WEEKDAYS)) {
				const d1 = WEEKDAYS.get(next().text.toLowerCase());
				let d2 = d1;
				const t = peek();
				if (t && t.kind === 'dash') {
					next();
					if (!isWord(WEEKDAYS)) fail('weekday expected after "-"');
					d2 = WEEKDAYS.get(next().text.toLowerCase());
				}
				for (let d = d1; ; d = (d + 1) % 7) {
					seen.add(d);
					if (d === d2) break;
				}
			} else {
				fail('weekday expected');
			}
			const t = peek();
			if (t?.kind !== 'comma') break;
			if (pos + 1 >= toks.length || toks[pos + 1].kind !== 'word') break;
			const word = toks[pos + 1].text.toLowerCase();
			if (!WEEKDAYS.has(word) && word !== 'ph') break;
			next();
		}
		if (rulePH) ph = true;
		return { days: seen.size === 7 && !rulePH ? 0 : seen.size, ph: rulePH };
	}

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
	function times() {
		for (;;) {
			const t = next();
			if (t?.kind !== 'time') fail('time expected');
			const d = next();
			if (d?.kind !== 'dash') {
				if (d && d.text === '+') fail('open ends (+) are not supported');
				fail(`time span expected after ${t.text}`);
			}
			const e = next();
			if (e?.kind !== 'time') {
				if (e) unexpected(e);
				fail('end time expected');
			}
			if (t.n === 1440) fail('a span cannot start at 24:00');
			const n = peek();
			if (n && n.text === '+') fail('open ends (+) are not supported');
			const c = peek();
			if (c?.kind !== 'comma' || pos + 1 >= toks.length || toks[pos + 1].kind !== 'time') return;
			next();
		}
	}

	/* one rule; true if a "," starts an additional one */
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
	function rule() {
		let hasDates = false;
		let on = { days: 0, ph: false };
		let t = peek();
		if (t && t.kind === 'num' && t.text.length === 4) {
			const year = next().n;
			if (!isWord(MONTHS)) fail('a year must be followed by a month');
			dates(year);
			hasDates = true;
		} else if (isWord(MONTHS)) {
			dates(0);
			hasDates = true;
		}
		if (isWord(WEEKDAYS) || isPH()) on = weekdays();
		let timed = false;
		t = peek();
		if (t && t.kind === '24/7') {
			next();
			timed = true;
		} else if (t && t.kind === 'time') {
			times();
			timed = true;
		}
		let off = false;
		let unknown = false;
		t = peek();
		if (t && t.kind === 'word') {
			const word = t.text.toLowerCase();
			if (word === 'open') next();
			else if (word === 'off' || word === 'closed') {
				next();
				off = true;
			} else if (word === 'unknown') {
				next();
				unknown = true;
			}
		}
		let comment = '';
		t = peek();
		if (t && t.kind === 'comment') {
			comment = next().text.trim();
			if (!timed && !off) unknown = true;
		}
		t = peek();
		if (!t) {
			if (!hasDates && !on.days && !on.ph && !timed && !off && !unknown && comment === '') fail('empty rule');
			return false;
		}
		if (t.kind === 'comma' && (timed || off || unknown)) {
			next();
			if (!peek()) fail('nothing after ","');
			return true;
		}
		return unexpected(t);
	}

	while (rule());
	return ph;
}

/* Parses an opening_hours text as the core does. Returns { ph }, whether
   a rule names public holidays; throws a HoursError the core would
   report. */
function parseHours(text) {
	if (new TextEncoder().encode(text).length > MAX_HOURS_BYTES) fail(`longer than ${MAX_HOURS_BYTES} characters`);
	if (text.indexOf('||') >= 0) fail('fallback rules (||) are not supported');
	const parts = [];
	let quoted = false;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		if (text[i] === '"') quoted = !quoted;
		else if (text[i] === ';' && !quoted) {
			parts.push(text.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(text.slice(start));
	let ph = false;
	let rules = 0;
	parts.forEach((part) => {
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

/* ---------- instance.json (instance.Load, settings.Resolve) ---------- */

const LANGUAGES = ['de', 'en'];
const DEFAULT_LANGUAGE = 'en';
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;
const YEAR_MINUTES = 365 * 24 * 60;
const DAY_SECONDS = 24 * 60 * 60;
/* zeroUnset: the core reads 0 as "not set" */
const INT_RANGES = [
	{ key: 'fetchIntervalMinutes', min: 0, max: YEAR_MINUTES },
	{ key: 'fetchTimeoutMinutes', min: 1, max: YEAR_MINUTES, zeroUnset: true },
	{ key: 'maxEventsPerSource', min: 1, max: 1000000, zeroUnset: true },
	{ key: 'httpCacheMaxMB', min: 1, max: 1048576, zeroUnset: true },
	{ key: 'maxConnections', min: 1, max: 1000000, zeroUnset: true },
	{ key: 'maxConnectionsPerClient', min: 0, max: 1000000 },
	{ key: 'headerTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'bodyTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'idleTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'stallTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'crowdedStallTimeoutSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'minRateGraceSeconds', min: 1, max: DAY_SECONDS },
	{ key: 'minRateBytesPerSecond', min: 1, max: 1073741824 },
	{ key: 'maxHeaderBytes', min: 1024, max: 16777216 },
	{ key: 'shutdownDelaySeconds', min: 0, max: 60 },
];
const CHOICES = {
	logClientIp: ['full', 'truncated', 'off'],
	logFormat: ['text', 'json'],
	logLevel: ['debug', 'info', 'warn', 'error'],
};

/* schemaVersion is not looked at here: assets/migrations.js knows the
   formats */
function instanceProblems(obj) {
	const p = [];
	if (!str(obj.name).trim()) p.push('“name” is missing');
	const zone = str(obj.timezone);
	if (zone && !validTimeZone(zone)) p.push(`unknown time zone ${q(zone)}`);
	const language = str(obj.language);
	const tagged = LANGUAGE_TAG.test(language.trim());
	if (language && !tagged) p.push('“language” must be a language tag such as en, de or de-AT');
	if (Array.isArray(obj.languages)) {
		const seen = [];
		obj.languages.filter(isString).forEach((entry) => {
			const code = entry.trim().toLowerCase();
			if (LANGUAGES.indexOf(code) < 0)
				p.push(`“languages”: there are no interface texts for ${q(entry)}, only for ${LANGUAGES.join(', ')}`);
			else if (seen.indexOf(code) >= 0) p.push(`“languages” lists ${q(code)} twice`);
			else seen.push(code);
		});
		const base = (tagged ? language.trim() : DEFAULT_LANGUAGE).split('-')[0].toLowerCase();
		if (seen.indexOf(base) >= 0) p.push(`“languages” repeats ${q(base)}, which is already the language of the site`);
	}
	INT_RANGES.forEach((r) => {
		const v = obj[r.key];
		if (!Number.isInteger(v) || (r.zeroUnset && v === 0)) return;
		if (v < r.min || v > r.max) p.push(`${q(r.key)} must be a whole number from ${r.min} to ${r.max}`);
	});
	Object.keys(CHOICES).forEach((key) => {
		const v = str(obj[key]);
		if (v && CHOICES[key].indexOf(v.trim().toLowerCase()) < 0)
			p.push(`${q(key)} must be one of ${CHOICES[key].join(', ')}`);
	});
	return p;
}

/* ---------- categories.json (categories.Load) ---------- */

function categoriesProblems(obj) {
	const p = [];
	const fallback = str(obj.fallback);
	if (!fallback) p.push('“fallback” is missing');
	const list = arr(obj.categories).filter(isObject);
	if (!list.length) {
		p.push('“categories” is empty');
		return p;
	}
	const names = new Set();
	const groups = new Map();
	list.forEach((c, i) => {
		const name = str(c.name);
		if (!name) {
			p.push(`category ${i + 1} has no name`);
			return;
		}
		if (!arr(c.icon).length) p.push(`category ${q(name)} has no icon`);
		if (names.has(name)) p.push(`category ${q(name)} is listed twice`);
		names.add(name);
		if (str(c.group)) groups.set(name, c.group);
	});
	if (fallback && !names.has(fallback)) p.push(`the fallback ${q(fallback)} is not one of the categories`);
	groups.forEach((group, member) => {
		if (!names.has(group) || group === member)
			p.push(`category ${q(member)}: the group ${q(group)} is not another category`);
		else if (groups.has(group))
			p.push(`category ${q(member)}: the group ${q(group)} is itself in a group (only one level)`);
	});
	return p;
}

/* ---------- places.json (places.Load, site.writePlaces) ---------- */

const PLACE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const ORIGIN_FIELDS = ['address', 'description', 'hours', 'openingHours', 'season', 'url'];
const MAX_ORIGIN_NAME = 100;

function isoDate(date) {
	const two = (n) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function originProblems(place) {
	const p = [];
	const origin = isObject(place.origin) ? place.origin : {};
	// one day of slack, as in the core
	const today = new Date();
	const limit = isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
	Object.keys(origin)
		.sort()
		.forEach((key) => {
			const o = isObject(origin[key]) ? origin[key] : {};
			const where = `origin ${q(key)}: `;
			if (ORIGIN_FIELDS.indexOf(key) < 0)
				p.push(`${where}not a detail that can have a source (${ORIGIN_FIELDS.join(', ')})`);
			else if (!str(place[key]).trim()) p.push(`${where}the place has no ${key}`);
			else if (!str(o.name).trim()) p.push(`${where}the name is missing`);
			else if (Array.from(o.name).length > MAX_ORIGIN_NAME)
				p.push(`${where}the name is longer than ${MAX_ORIGIN_NAME} characters`);
			else if (str(o.url) && !safeURL(o.url)) p.push(`${where}the url must be an absolute http or https URL`);
			else if (str(o.checked) && !validDate(o.checked)) p.push(`${where}“checked” must be a date YYYY-MM-DD`);
			else if (str(o.checked) > limit) p.push(`${where}“checked” is in the future`);
		});
	return p;
}

/* ctx.lists: the day lists of holidays.json ({ name: [entries] }), null
   if the instance has none; ctx.listsBroken: the core cannot read
   holidays.json. Without ctx.lists set, publicHolidays is not followed. */
function placesProblems(obj, ctx) {
	const p = [];
	const types = new Set();
	arr(obj.types).forEach((t, i) => {
		if (!isObject(t) || !str(t.name) || !arr(t.icon).length) p.push(`place type ${i + 1} needs a name and an icon`);
		else types.add(t.name);
	});
	const publicHolidays = str(obj.publicHolidays);
	const list = arr(obj.places).map((place) => (isObject(place) ? place : {}));
	const ids = new Set();
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
	list.forEach((place, i) => {
		const id = str(place.id);
		const name = str(place.name);
		const who = `place ${q(id)}`;
		if (!PLACE_ID.test(id))
			p.push(
				'place ' +
					(i + 1) +
					(name ? ` (${name})` : '') +
					': the id ' +
					q(id) +
					' must be lower-case letters, digits and hyphens',
			);
		else if (ids.has(id)) p.push(`the place id ${q(id)} is used twice`);
		ids.add(id);
		if (!name.trim()) p.push(`${who} has no name`);
		if (str(place.url) && !safeURL(place.url))
			p.push(`${who}: the url must be a plain http(s) address without user information`);
		if (!types.has(str(place.type))) p.push(`${who}: the type ${q(str(place.type))} is not one of the place types`);
		originProblems(place).forEach((text) => p.push(`${who}: ${text}`));
		const hours = str(place.hours);
		if (!hours.trim()) return;
		try {
			if (parseHours(hours).ph && !publicHolidays)
				p.push(`${who}: the hours name public holidays (PH), but “publicHolidays” names no day list`);
		} catch (e) {
			if (!(e instanceof HoursError)) throw e;
			p.push(`${who}: hours: ${e.message}`);
		}
	});
	// a ref must lead to exactly one place
	const refs = new Map();
	list.forEach((place) => {
		const id = str(place.id);
		arr(place.refs)
			.filter(isString)
			.forEach((ref) => {
				if (ref.trim() !== ref || ref === '')
					p.push(`place ${q(id)}: the ref ${q(ref)} must not be empty or start or end with spaces`);
				else if (ids.has(ref)) p.push(`place ${q(id)}: the ref ${q(ref)} is the id of a place`);
				else if (refs.has(ref)) p.push(`the ref ${q(ref)} is used by ${q(refs.get(ref))} and ${q(id)}`);
				refs.set(ref, id);
			});
	});
	if (publicHolidays && ctx && ctx.lists !== undefined) {
		if (ctx.listsBroken)
			p.push('“publicHolidays”: holidays.json has mistakes of its own, so the public holidays cannot be read');
		else if (!ctx.lists || !has(ctx.lists, publicHolidays))
			p.push(`“publicHolidays” names ${q(publicHolidays)}, which is not a day list in holidays.json`);
	}
	return p;
}

/* ---------- sources/*.json (config.ParseSource, sources.All) ---------- */

const SOURCE_TYPES = ['rss', 'json', 'html', 'ical', 'wcs', 'openlitfass'];
const AUTH_ENV = /^OL_AUTH_[A-Z0-9_]+$/;

function httpsURL(raw) {
	if (!/^https:\/\/[^/?#]/i.test(raw)) return false;
	try {
		return !!new URL(raw).hostname;
	} catch {
		return false;
	}
}

/* ctx.presets: the presets of the core ({ name: preset }), or not set if
   they are not known; then what a preset provides is not checked. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
function sourceProblems(obj, ctx) {
	const p = [];
	const presets = ctx?.presets;
	const presetName = str(obj.preset);
	let base = {};
	let complete = true;
	if (presetName) {
		const preset = presets && has(presets, presetName) ? presets[presetName] : null;
		if (/[/\\.]/.test(presetName) || (presets && !preset)) {
			p.push(`unknown preset ${q(presetName)}`);
			complete = false;
		} else if (!preset) {
			complete = false;
		} else {
			const given = isObject(obj.params) ? obj.params : {};
			const declared = isObject(preset.params) ? preset.params : {};
			Object.keys(given).forEach((key) => {
				if (!has(declared, key)) p.push(`the preset ${q(presetName)} has no parameter ${q(key)}`);
			});
			const values = {};
			const missing = [];
			Object.keys(declared).forEach((key) => {
				const value = str(given[key]).trim() || str(declared[key].default);
				if (!value && declared[key].required) missing.push(key);
				values[key] = value;
			});
			if (missing.length)
				p.push(
					'the preset ' +
						q(presetName) +
						' needs the parameter' +
						(missing.length === 1 ? ' ' : 's ') +
						missing.sort().join(', '),
				);
			const fill = (text) => Object.keys(values).reduce((s, key) => s.split(`{${key}}`).join(values[key]), str(text));
			const source = isObject(preset.source) ? preset.source : {};
			base = { type: fill(source.type), url: fill(source.url), authEnv: fill(source.authEnv), area: source.area };
		}
	}
	// the file is decoded on top of the preset: null leaves its value
	const pick = (key) => (obj[key] === null || obj[key] === undefined ? base[key] : obj[key]);
	const area = pick('area');
	if (isObject(area)) {
		const num = (v) => (typeof v === 'number' ? v : 0);
		if (num(area.lat) < -90 || num(area.lat) > 90) p.push('area: “lat” must be between -90 and 90');
		else if (num(area.lng) < -180 || num(area.lng) > 180) p.push('area: “lng” must be between -180 and 180');
		else if (!(num(area.radiusKm) > 0)) p.push('area: “radiusKm” must be greater than 0');
	}
	const authEnv = str(pick('authEnv'));
	if (authEnv && !AUTH_ENV.test(authEnv)) p.push('“authEnv” must start with OL_AUTH_ followed by A-Z, 0-9 or _');
	else if (authEnv && complete && !httpsURL(str(pick('url'))))
		p.push('“authEnv”: credentials are only sent over https, so “url” must start with https://');
	const type = str(pick('type'));
	if (complete && SOURCE_TYPES.indexOf(type) < 0) p.push(type ? `unknown type ${q(type)}` : '“type” is missing');
	return p;
}

/* ---------- inbox/*.json (sources.parseInboxFile) ---------- */

const INBOX_WEEKDAYS = [
	'so',
	'su',
	'sun',
	'mo',
	'mon',
	'di',
	'tu',
	'tue',
	'mi',
	'we',
	'wed',
	'do',
	'th',
	'thu',
	'fr',
	'fri',
	'sa',
	'sat',
];

/* ctx.lists as for places.json; without it set, the entries of "dates"
   and "except" are not checked */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: shortened in #115
function inboxProblems(obj, ctx) {
	const p = [];
	if (!str(obj.title).trim()) p.push('“title” is missing');
	const repeat = obj.repeat;
	if (repeat === null || repeat === undefined) {
		if (!validDate(str(obj.date))) p.push('“date” must be a date YYYY-MM-DD');
		return p;
	}
	if (!isObject(repeat)) return p;
	const weekdays = arr(repeat.weekdays).filter(isString);
	const unknown = weekdays.filter((w) => INBOX_WEEKDAYS.indexOf(w.trim().toLowerCase()) < 0);
	unknown.forEach((w) => p.push(`repeat: unknown weekday ${q(w)} (use mo, di, mi, do, fr, sa, so)`));
	if (!weekdays.length && !arr(repeat.dates).length) p.push('repeat needs “weekdays” (with “from”) or “dates”');
	if (ctx && ctx.lists !== undefined) {
		const lists = ctx.lists || {};
		['dates', 'except'].forEach((key) =>
			arr(repeat[key])
				.filter(isString)
				.forEach((entry) => {
					if (!has(lists, entry.trim()) && !parseDay(entry))
						p.push(`repeat: “${key}”: ${q(entry)} is neither a day nor a day list in holidays.json`);
				}),
		);
	}
	if (weekdays.length && !unknown.length) {
		const from = str(repeat.from);
		const until = str(repeat.until);
		const yearly = (text) => parseDay(text)?.kind === 'yearly';
		if (!from) p.push('repeat: “weekdays” needs “from”');
		else if (yearly(from)) {
			if (!yearly(until)) p.push('repeat: a season (“from” as MM-DD) needs “until” as MM-DD too');
		} else if (!validDate(from)) p.push('repeat: “from” must be YYYY-MM-DD or MM-DD');
		else if (until && !validDate(until)) p.push('repeat: “until” must be YYYY-MM-DD');
	}
	return p;
}

/* ---------- the files of an instance ---------- */

const RULES = {
	instance: instanceProblems,
	categories: categoriesProblems,
	places: placesProblems,
	source: sourceProblems,
	inbox: inboxProblems,
};
/* what the core does about a mistake in a file of each kind: after the
   path of the file, and as a sentence of its own */
const EFFECTS = {
	instance: ['stops openLitfass from starting', 'openLitfass does not start with it.'],
	categories: ['makes every fetch run fail', 'Every fetch run fails with it.'],
	places: ['keeps the site from being built', 'The site is not built with it.'],
	source: ['makes openLitfass skip this source', 'openLitfass skips this source because of it.'],
	inbox: ['makes openLitfass leave this event out', 'openLitfass leaves this event out because of it.'],
};

/* the kind of a file of an instance, '' if the core does not read it
   strictly; *.example.json are templates the core skips */
function kindOf(path) {
	if (path === 'instance.json') return 'instance';
	if (path === 'categories.json') return 'categories';
	if (path === 'places.json') return 'places';
	const m = /^(sources|inbox)\/[^/]+\.json$/.exec(path);
	if (!m || /\.example\.json$/.test(path)) return '';
	return m[1] === 'sources' ? 'source' : 'inbox';
}

/* Everything in obj, the parsed file at path, that the core refuses:
   texts without a full stop, e.g. 'unknown field “nme” (did you mean
   “name”?)'. ctx: see the functions of each kind. */
function fileProblems(path, obj, ctx) {
	const kind = kindOf(path);
	if (!kind || !isObject(obj)) return [];
	return fieldProblems(kind, obj).concat(RULES[kind](obj, ctx || {}));
}

/* what the core refuses in a source: unknown fields and wrong values */
function sourceFileProblems(obj, ctx) {
	return fieldProblems('source', obj).concat(sourceProblems(obj, ctx || {}));
}

const effect = (kind) => EFFECTS[kind][0];
const effectSentence = (kind) => EFFECTS[kind][1];
const languages = { shipped: LANGUAGES, default: DEFAULT_LANGUAGE, tag: LANGUAGE_TAG };

export {
	CHOICES as choices,
	effect,
	effectSentence,
	fieldProblems as fields,
	fileProblems as file,
	HoursError,
	INT_RANGES as ranges,
	kindOf,
	languages,
	parseDay,
	parseHours,
	safeURL,
	sourceFileProblems as source,
};
