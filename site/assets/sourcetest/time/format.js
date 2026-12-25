/* Go's time/format.go: parsing a value by a layout. */

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
];
const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];

const S = {
	longMonth: 1,
	month: 2,
	numMonth: 3,
	zeroMonth: 4,
	longWeekDay: 5,
	weekDay: 6,
	day: 7,
	underDay: 8,
	zeroDay: 9,
	underYearDay: 10,
	zeroYearDay: 11,
	hour: 12,
	hour12: 13,
	zeroHour12: 14,
	minute: 15,
	zeroMinute: 16,
	second: 17,
	zeroSecond: 18,
	longYear: 19,
	year: 20,
	PM: 21,
	pm: 22,
	tz: 23,
	iso8601TZ: 24,
	iso8601SecondsTZ: 25,
	iso8601ShortTZ: 26,
	iso8601ColonTZ: 27,
	iso8601ColonSecondsTZ: 28,
	numTZ: 29,
	numSecondsTz: 30,
	numShortTZ: 31,
	numColonTZ: 32,
	numColonSecondsTZ: 33,
	fracSecond0: 34,
	fracSecond9: 35,
};

function isDigitAt(s, i) {
	const c = s.charCodeAt(i);
	return c >= 48 && c <= 57;
}

function startsWithLower(s) {
	const c = s.charCodeAt(0);
	return c >= 97 && c <= 122;
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function nextStdChunk(layout) {
	for (let i = 0; i < layout.length; i++) {
		const c = layout[i];
		const at = (s) => layout.startsWith(s, i);
		const ret = (std, len, digits) => ({
			prefix: layout.slice(0, i),
			std: std,
			suffix: layout.slice(i + len),
			digits: digits,
		});
		switch (c) {
			case 'J':
				if (at('Jan')) {
					if (at('January')) return ret(S.longMonth, 7);
					if (!startsWithLower(layout.slice(i + 3))) return ret(S.month, 3);
				}
				break;
			case 'M':
				if (at('Mon')) {
					if (at('Monday')) return ret(S.longWeekDay, 6);
					if (!startsWithLower(layout.slice(i + 3))) return ret(S.weekDay, 3);
				}
				if (at('MST')) return ret(S.tz, 3);
				break;
			case '0':
				if (layout[i + 1] >= '1' && layout[i + 1] <= '6')
					return ret(
						[S.zeroMonth, S.zeroDay, S.zeroHour12, S.zeroMinute, S.zeroSecond, S.year][layout.charCodeAt(i + 1) - 49],
						2,
					);
				if (layout[i + 1] === '0' && layout[i + 2] === '2') return ret(S.zeroYearDay, 3);
				break;
			case '1':
				if (layout[i + 1] === '5') return ret(S.hour, 2);
				return ret(S.numMonth, 1);
			case '2':
				if (at('2006')) return ret(S.longYear, 4);
				return ret(S.day, 1);
			case '_':
				if (layout[i + 1] === '2') {
					if (layout.slice(i + 1, i + 5) === '2006')
						return { prefix: layout.slice(0, i + 1), std: S.longYear, suffix: layout.slice(i + 5) };
					return ret(S.underDay, 2);
				}
				if (layout[i + 1] === '_' && layout[i + 2] === '2') return ret(S.underYearDay, 3);
				break;
			case '3':
				return ret(S.hour12, 1);
			case '4':
				return ret(S.minute, 1);
			case '5':
				return ret(S.second, 1);
			case 'P':
				if (layout[i + 1] === 'M') return ret(S.PM, 2);
				break;
			case 'p':
				if (layout[i + 1] === 'm') return ret(S.pm, 2);
				break;
			case '-':
				if (at('-070000')) return ret(S.numSecondsTz, 7);
				if (at('-07:00:00')) return ret(S.numColonSecondsTZ, 9);
				if (at('-0700')) return ret(S.numTZ, 5);
				if (at('-07:00')) return ret(S.numColonTZ, 6);
				if (at('-07')) return ret(S.numShortTZ, 3);
				break;
			case 'Z':
				if (at('Z070000')) return ret(S.iso8601SecondsTZ, 7);
				if (at('Z07:00:00')) return ret(S.iso8601ColonSecondsTZ, 9);
				if (at('Z0700')) return ret(S.iso8601TZ, 5);
				if (at('Z07:00')) return ret(S.iso8601ColonTZ, 6);
				if (at('Z07')) return ret(S.iso8601ShortTZ, 3);
				break;
			case '.':
			case ',':
				if (layout[i + 1] === '0' || layout[i + 1] === '9') {
					const ch = layout[i + 1];
					let j = i + 1;
					while (j < layout.length && layout[j] === ch) j++;
					if (!isDigitAt(layout, j)) return ret(ch === '0' ? S.fracSecond0 : S.fracSecond9, j - i, j - (i + 1));
				}
				break;
			default:
				break;
		}
	}
	return { prefix: layout, std: 0, suffix: '' };
}

function lookupName(tab, val) {
	for (let k = 0; k < tab.length; k++) {
		const name = tab[k];
		if (val.length < name.length) continue;
		let ok = true;
		for (let j = 0; j < name.length && ok; j++) {
			let c1 = val.charCodeAt(j);
			let c2 = name.charCodeAt(j);
			if (c1 !== c2) {
				c1 |= 32;
				c2 |= 32;
				ok = c1 === c2 && c1 >= 97 && c1 <= 122;
			}
		}
		if (ok) return [k, val.slice(name.length)];
	}
	return null;
}

function getnum(s, fixed) {
	if (!isDigitAt(s, 0)) return null;
	if (!isDigitAt(s, 1)) return fixed ? null : [s.charCodeAt(0) - 48, s.slice(1)];
	return [(s.charCodeAt(0) - 48) * 10 + s.charCodeAt(1) - 48, s.slice(2)];
}

function getnum3(s, fixed) {
	let v = 0;
	let k = 0;
	for (; k < 3 && isDigitAt(s, k); k++) v = v * 10 + s.charCodeAt(k) - 48;
	if (k === 0 || (fixed && k !== 3)) return null;
	return [v, s.slice(k)];
}

function atoi(s) {
	return /^[+-]?\d+$/.test(s) ? Number(s) : null;
}

function cutspace(s) {
	let k = 0;
	while (s[k] === ' ') k++;
	return s.slice(k);
}

function skip(value, prefix) {
	while (prefix.length > 0) {
		if (prefix[0] === ' ') {
			if (value.length > 0 && value[0] !== ' ') return null;
			prefix = cutspace(prefix);
			value = cutspace(value);
			continue;
		}
		if (value.length === 0 || value[0] !== prefix[0]) return null;
		prefix = prefix.slice(1);
		value = value.slice(1);
	}
	return value;
}

function parseSignedOffset(value) {
	const sign = value[0];
	if (sign !== '-' && sign !== '+') return 0;
	const m = /^\d+/.exec(value.slice(1));
	if (!m || Number(m[0]) > 12) return 0;
	return 1 + m[0].length;
}

function parseTimeZone(value) {
	if (value.length < 3) return 0;
	if (value.startsWith('ChST') || value.startsWith('MeST')) return 4;
	if (value.startsWith('GMT')) return value.length === 3 ? 3 : 3 + parseSignedOffset(value.slice(3));
	if (value[0] === '+' || value[0] === '-') return parseSignedOffset(value);
	let nUpper = 0;
	for (; nUpper < 6 && nUpper < value.length; nUpper++) {
		const c = value.charCodeAt(nUpper);
		if (c < 65 || c > 90) break;
	}
	switch (nUpper) {
		case 5:
			return value[4] === 'T' ? 5 : 0;
		case 4:
			return value[3] === 'T' || value.startsWith('WITA') ? 4 : 0;
		case 3:
			return 3;
		default:
			return 0;
	}
}

function parseNanoseconds(value, nbytes) {
	if (value[0] !== '.' && value[0] !== ',') return null;
	let digits = value.slice(1, nbytes);
	if (!/^\d+$/.test(digits)) return null;
	if (digits.length > 9) digits = digits.slice(0, 9);
	return Number(digits.padEnd(9, '0'));
}

function isLeap(y) {
	return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}

function daysIn(month, year) {
	if (month === 2 && isLeap(year)) return 29;
	return DAYS_BEFORE[month] - DAYS_BEFORE[month - 1];
}

/* time.parse: the wall clock fields and the zone the value names, or
   { error } */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function parseLayout(layout, value) {
	const alayout = layout;
	const avalue = value;
	const fail = (msg) => ({ error: `parsing time “${avalue}” as “${alayout}”${msg ? `: ${msg}` : ''}` });
	let amSet = false;
	let pmSet = false;
	let year = 0;
	let month = -1;
	let day = -1;
	let yday = -1;
	let hour = 0;
	let min = 0;
	let sec = 0;
	let nsec = 0;
	let zone = null;
	for (;;) {
		const before = layout;
		const chunk = nextStdChunk(layout);
		const rest = skip(value, chunk.prefix);
		if (rest === null) return fail(`cannot parse “${value}” as “${chunk.prefix}”`);
		value = rest;
		if (chunk.std === 0) {
			if (value.length !== 0) return fail(`extra text: “${value}”`);
			break;
		}
		layout = chunk.suffix;
		const std = chunk.std;
		const hold = value;
		let bad = false;
		let range = '';
		let r;
		switch (std) {
			case S.year:
				if (value.length < 2) {
					bad = true;
					break;
				}
				year = atoi(value.slice(0, 2));
				value = value.slice(2);
				if (year === null) {
					bad = true;
					break;
				}
				year += year >= 69 ? 1900 : 2000;
				break;
			case S.longYear:
				if (value.length < 4 || !isDigitAt(value, 0)) {
					bad = true;
					break;
				}
				year = atoi(value.slice(0, 4));
				value = value.slice(4);
				if (year === null) bad = true;
				break;
			case S.month:
			case S.longMonth:
				r = lookupName(std === S.month ? SHORT_MONTHS : LONG_MONTHS, value);
				if (!r) {
					bad = true;
					break;
				}
				month = r[0] + 1;
				value = r[1];
				break;
			case S.numMonth:
			case S.zeroMonth:
				r = getnum(value, std === S.zeroMonth);
				if (!r) {
					bad = true;
					break;
				}
				[month, value] = r;
				if (month <= 0 || month > 12) range = 'month';
				break;
			case S.weekDay:
			case S.longWeekDay:
				r = lookupName(std === S.weekDay ? SHORT_DAYS : LONG_DAYS, value);
				if (!r) {
					bad = true;
					break;
				}
				value = r[1];
				break;
			case S.day:
			case S.underDay:
			case S.zeroDay:
				if (std === S.underDay && value[0] === ' ') value = value.slice(1);
				r = getnum(value, std === S.zeroDay);
				if (!r) {
					bad = true;
					break;
				}
				[day, value] = r;
				break;
			case S.underYearDay:
			case S.zeroYearDay:
				for (let k = 0; k < 2; k++) if (std === S.underYearDay && value[0] === ' ') value = value.slice(1);
				r = getnum3(value, std === S.zeroYearDay);
				if (!r) {
					bad = true;
					break;
				}
				[yday, value] = r;
				break;
			case S.hour:
				r = getnum(value, false);
				if (!r) {
					bad = true;
					break;
				}
				[hour, value] = r;
				if (hour >= 24) range = 'hour';
				break;
			case S.hour12:
			case S.zeroHour12:
				r = getnum(value, std === S.zeroHour12);
				if (!r) {
					bad = true;
					break;
				}
				[hour, value] = r;
				if (hour > 12) range = 'hour';
				break;
			case S.minute:
			case S.zeroMinute:
				r = getnum(value, std === S.zeroMinute);
				if (!r) {
					bad = true;
					break;
				}
				[min, value] = r;
				if (min >= 60) range = 'minute';
				break;
			case S.second:
			case S.zeroSecond: {
				r = getnum(value, std === S.zeroSecond);
				if (!r) {
					bad = true;
					break;
				}
				[sec, value] = r;
				if (sec >= 60) {
					range = 'second';
					break;
				}
				if (value.length >= 2 && (value[0] === '.' || value[0] === ',') && isDigitAt(value, 1)) {
					const next = nextStdChunk(layout).std;
					if (next === S.fracSecond0 || next === S.fracSecond9) break;
					let k = 2;
					while (k < value.length && isDigitAt(value, k)) k++;
					nsec = parseNanoseconds(value, k);
					if (nsec === null) bad = true;
					value = value.slice(k);
				}
				break;
			}
			case S.PM:
			case S.pm: {
				if (value.length < 2) {
					bad = true;
					break;
				}
				const p = value.slice(0, 2);
				value = value.slice(2);
				if (p === (std === S.PM ? 'PM' : 'pm')) pmSet = true;
				else if (p === (std === S.PM ? 'AM' : 'am')) amSet = true;
				else bad = true;
				break;
			}
			case S.iso8601TZ:
			case S.iso8601ShortTZ:
			case S.iso8601ColonTZ:
			case S.iso8601SecondsTZ:
			case S.iso8601ColonSecondsTZ:
			case S.numTZ:
			case S.numShortTZ:
			case S.numColonTZ:
			case S.numSecondsTz:
			case S.numColonSecondsTZ: {
				if (std >= S.iso8601TZ && std <= S.iso8601ColonSecondsTZ && value[0] === 'Z') {
					value = value.slice(1);
					zone = { utc: true };
					break;
				}
				let sign;
				let hh;
				let mm;
				let ss;
				if (std === S.iso8601ColonTZ || std === S.numColonTZ) {
					if (value.length < 6 || value[3] !== ':') {
						bad = true;
						break;
					}
					[sign, hh, mm, ss, value] = [value[0], value.slice(1, 3), value.slice(4, 6), '00', value.slice(6)];
				} else if (std === S.numShortTZ || std === S.iso8601ShortTZ) {
					if (value.length < 3) {
						bad = true;
						break;
					}
					[sign, hh, mm, ss, value] = [value[0], value.slice(1, 3), '00', '00', value.slice(3)];
				} else if (std === S.iso8601ColonSecondsTZ || std === S.numColonSecondsTZ) {
					if (value.length < 9 || value[3] !== ':' || value[6] !== ':') {
						bad = true;
						break;
					}
					[sign, hh, mm, ss, value] = [
						value[0],
						value.slice(1, 3),
						value.slice(4, 6),
						value.slice(7, 9),
						value.slice(9),
					];
				} else if (std === S.iso8601SecondsTZ || std === S.numSecondsTz) {
					if (value.length < 7) {
						bad = true;
						break;
					}
					[sign, hh, mm, ss, value] = [
						value[0],
						value.slice(1, 3),
						value.slice(3, 5),
						value.slice(5, 7),
						value.slice(7),
					];
				} else {
					if (value.length < 5) {
						bad = true;
						break;
					}
					[sign, hh, mm, ss, value] = [value[0], value.slice(1, 3), value.slice(3, 5), '00', value.slice(5)];
				}
				const h = getnum(hh, true);
				const m = h && getnum(mm, true);
				const s2 = m && getnum(ss, true);
				if (!s2) {
					bad = true;
					break;
				}
				if (h[0] > 24) range = 'time zone offset hour';
				if (m[0] > 60) range = 'time zone offset minute';
				if (s2[0] > 60) range = 'time zone offset second';
				let offset = (h[0] * 60 + m[0]) * 60 + s2[0];
				if (sign === '-') offset = -offset;
				else if (sign !== '+') {
					bad = true;
					break;
				}
				zone = { offset: offset };
				break;
			}
			case S.tz: {
				if (value.startsWith('UTC')) {
					zone = { utc: true };
					value = value.slice(3);
					break;
				}
				const len = parseTimeZone(value);
				if (!len) {
					bad = true;
					break;
				}
				zone = { name: value.slice(0, len) };
				value = value.slice(len);
				break;
			}
			case S.fracSecond0: {
				const ndigit = 1 + chunk.digits;
				if (value.length < ndigit) {
					bad = true;
					break;
				}
				nsec = parseNanoseconds(value, ndigit);
				if (nsec === null) bad = true;
				value = value.slice(ndigit);
				break;
			}
			case S.fracSecond9: {
				if (value.length < 2 || (value[0] !== '.' && value[0] !== ',') || !isDigitAt(value, 1)) break;
				let k = 0;
				while (k + 1 < value.length && isDigitAt(value, k + 1)) k++;
				nsec = parseNanoseconds(value, 1 + k);
				if (nsec === null) bad = true;
				value = value.slice(1 + k);
				break;
			}
			default:
				break;
		}
		if (range) return fail(`${range} out of range`);
		if (bad)
			return fail(
				'cannot parse “' +
					hold +
					'” as “' +
					before.slice(chunk.prefix.length, before.length - chunk.suffix.length) +
					'”',
			);
	}
	if (pmSet && hour < 12) hour += 12;
	else if (amSet && hour === 12) hour = 0;
	if (yday >= 0) {
		let d = 0;
		let m = 0;
		if (isLeap(year)) {
			if (yday === 31 + 29) {
				m = 2;
				d = 29;
			} else if (yday > 31 + 29) {
				yday--;
			}
		}
		if (yday < 1 || yday > 365) return fail('day-of-year out of range');
		if (m === 0) {
			m = Math.floor((yday - 1) / 31) + 1;
			if (DAYS_BEFORE[m] < yday) m++;
			d = yday - DAYS_BEFORE[m - 1];
		}
		if (month >= 0 && month !== m) return fail('day-of-year does not match month');
		month = m;
		if (day >= 0 && day !== d) return fail('day-of-year does not match day');
		day = d;
	} else {
		if (month < 0) month = 1;
		if (day < 0) day = 1;
	}
	if (day < 1 || day > daysIn(month, year)) return fail('day out of range');
	return { wall: { year: year, month: month, day: day, hour: hour, min: min, sec: sec, nsec: nsec }, zone: zone };
}

export { daysIn, LONG_DAYS, LONG_MONTHS, parseLayout, SHORT_DAYS, SHORT_MONTHS };
