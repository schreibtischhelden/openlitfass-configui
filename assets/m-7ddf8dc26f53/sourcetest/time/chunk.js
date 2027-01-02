/* Go's time/format.go: the next element of a layout (nextStdChunk). */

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

// "01" … "06"
const ZERO_FIELDS = [S.zeroMonth, S.zeroDay, S.zeroHour12, S.zeroMinute, S.zeroSecond, S.year];

/* the elements that are their own text, by first character; the order
   decides between prefixes of each other */
const LITERALS = {
	1: [
		['15', S.hour],
		['1', S.numMonth],
	],
	2: [
		['2006', S.longYear],
		['2', S.day],
	],
	3: [['3', S.hour12]],
	4: [['4', S.minute]],
	5: [['5', S.second]],
	P: [['PM', S.PM]],
	p: [['pm', S.pm]],
	'-': [
		['-070000', S.numSecondsTz],
		['-07:00:00', S.numColonSecondsTZ],
		['-0700', S.numTZ],
		['-07:00', S.numColonTZ],
		['-07', S.numShortTZ],
	],
	Z: [
		['Z070000', S.iso8601SecondsTZ],
		['Z07:00:00', S.iso8601ColonSecondsTZ],
		['Z0700', S.iso8601TZ],
		['Z07:00', S.iso8601ColonTZ],
		['Z07', S.iso8601ShortTZ],
	],
};

function isDigitAt(s, i) {
	const c = s.charCodeAt(i);
	return c >= 48 && c <= 57;
}

function startsWithLower(s) {
	const c = s.charCodeAt(0);
	return c >= 97 && c <= 122;
}

/* "January", "Jan", "Monday", "Mon" and "MST" */
function nameAt(layout, i) {
	const at = (s) => layout.startsWith(s, i);
	const short = (s) => at(s) && !startsWithLower(layout.slice(i + 3));
	if (at('January')) return { std: S.longMonth, len: 7 };
	if (short('Jan')) return { std: S.month, len: 3 };
	if (at('Monday')) return { std: S.longWeekDay, len: 6 };
	if (short('Mon')) return { std: S.weekDay, len: 3 };
	if (at('MST')) return { std: S.tz, len: 3 };
	return null;
}

/* "_2", "__2" and "_2006", where the "_" stays literal */
function underscoreAt(layout, i) {
	if (layout[i + 1] === '2') {
		if (layout.slice(i + 1, i + 5) === '2006') return { std: S.longYear, len: 5, skip: 1 };
		return { std: S.underDay, len: 2 };
	}
	if (layout[i + 1] === '_' && layout[i + 2] === '2') return { std: S.underYearDay, len: 3 };
	return null;
}

function zeroAt(layout, i) {
	if (layout[i + 1] >= '1' && layout[i + 1] <= '6') return { std: ZERO_FIELDS[layout.charCodeAt(i + 1) - 49], len: 2 };
	if (layout[i + 1] === '0' && layout[i + 2] === '2') return { std: S.zeroYearDay, len: 3 };
	return null;
}

/* ".000" and ".999" */
function fractionAt(layout, i) {
	const ch = layout[i + 1];
	if (ch !== '0' && ch !== '9') return null;
	let j = i + 1;
	while (j < layout.length && layout[j] === ch) j++;
	if (isDigitAt(layout, j)) return null;
	return { std: ch === '0' ? S.fracSecond0 : S.fracSecond9, len: j - i, digits: j - (i + 1) };
}

/* the element that starts at layout[i], or null */
function elementAt(layout, i) {
	const c = layout[i];
	if (c === 'J' || c === 'M') return nameAt(layout, i);
	if (c === '_') return underscoreAt(layout, i);
	if (c === '0') return zeroAt(layout, i);
	if (c === '.' || c === ',') return fractionAt(layout, i);
	const literal = Object.hasOwn(LITERALS, c) && LITERALS[c].find(([text]) => layout.startsWith(text, i));
	return literal ? { std: literal[1], len: literal[0].length } : null;
}

function nextStdChunk(layout) {
	for (let i = 0; i < layout.length; i++) {
		const e = elementAt(layout, i);
		if (e)
			return {
				prefix: layout.slice(0, i + (e.skip || 0)),
				std: e.std,
				suffix: layout.slice(i + e.len),
				digits: e.digits,
			};
	}
	return { prefix: layout, std: 0, suffix: '' };
}

export { isDigitAt, nextStdChunk, S };
