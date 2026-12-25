/* Go's regexp/syntax: character classes, [...]. */
import { readEscape } from './escape.js';
import { goErr } from './parser.js';
import { complement, hexEscape, POSIX, rangesToClass } from './sets.js';

/* [:alpha:] at p.chars[j], or null */
function posixClass(p, j) {
	const end = p.chars.indexOf(']', j);
	const m = /^\[:(\^?)([a-z]+):\]$/.exec(p.chars.slice(j, end + 1).join(''));
	if (!m) return null;
	if (!POSIX[m[2]]) throw goErr(p, `invalid character class range: \`[:${m[1]}${m[2]}:]\``);
	return { text: rangesToClass(m[1] ? complement(POSIX[m[2]]) : POSIX[m[2]]), next: end + 1 };
}

/* one item of a class at p.chars[j]: { text, cp (single characters only), next } */
function classAtom(p, j) {
	const c = p.chars[j];
	if (c === '[' && p.chars[j + 1] === ':') {
		const posix = posixClass(p, j);
		if (posix) return posix;
	}
	if (c === '\\') {
		p.i = j;
		const text = readEscape(p, true);
		const single = /^\\u\{([0-9a-f]+)\}$/.exec(text);
		return { text: text, cp: single ? parseInt(single[1], 16) : undefined, next: p.i };
	}
	const cp = c.codePointAt(0);
	return { text: hexEscape(cp), cp: cp, next: j + 1 };
}

/* an atom or a range of two, at p.chars[j]: { text, next } */
function classItem(p, j) {
	const a = classAtom(p, j);
	const k = a.next;
	if (a.cp === undefined || p.chars[k] !== '-' || k + 1 >= p.n || p.chars[k + 1] === ']') return a;
	const b = classAtom(p, k + 1);
	if (b.cp === undefined || b.cp < a.cp)
		throw goErr(p, `invalid character class range: \`${p.chars.slice(k - 1, b.next).join('')}\``);
	return { text: `${a.text}-${b.text}`, next: b.next };
}

/* at p.chars[p.i] === '['; returns the JavaScript class */
function readClass(p) {
	const start = p.i;
	let j = p.i + 1;
	let body = '';
	const negated = p.chars[j] === '^';
	if (negated) j++;
	// a "]" as the first item is a character
	for (let first = true; ; first = false) {
		if (j >= p.n) throw goErr(p, `missing closing ]: \`${p.chars.slice(start).join('')}\``);
		if (p.chars[j] === ']' && !first) break;
		const item = classItem(p, j);
		body += item.text;
		j = item.next;
	}
	p.i = j + 1;
	return `[${negated ? '^' : ''}${body}]`;
}

export { readClass };
