/* Go's time/format.go: reading names, numbers and zones from a value. */
import { isDigitAt } from './chunk.js';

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

/* the length of a time zone abbreviation at the start of value, or 0 */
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

export { atoi, getnum, getnum3, lookupName, parseNanoseconds, parseTimeZone, skip };
