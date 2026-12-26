/* Go's regexp/syntax: the escapes. */
import { RegexError } from './error.js';
import { goErr } from './parser.js';
import { complement, GENERAL_CATEGORIES, hexEscape, rangesToClass, SPACE_RANGES } from './sets.js';

const CONTROL_CODES = { a: 0x07, f: 0x0c, t: 0x09, n: 0x0a, r: 0x0d, v: 0x0b };
const ASSERTIONS = { A: '(?<![\\s\\S])', z: '(?![\\s\\S])' };

/* \x41 or \x{1F600} */
function hexCode(p) {
	if (p.chars[p.i] === '{') {
		const end = p.chars.indexOf('}', p.i);
		const hex = end < 0 ? '' : p.chars.slice(p.i + 1, end).join('');
		if (!/^[0-9a-fA-F]+$/.test(hex) || parseInt(hex, 16) > 0x10ffff)
			throw goErr(p, `invalid escape sequence: \`\\x{${hex}\``);
		p.i = end + 1;
		return hexEscape(parseInt(hex, 16));
	}
	const hex = p.chars.slice(p.i, p.i + 2).join('');
	if (!/^[0-9a-fA-F]{2}$/.test(hex)) throw goErr(p, `invalid escape sequence: \`\\x${hex}\``);
	p.i += 2;
	return hexEscape(parseInt(hex, 16));
}

/* the name after \p or \P, with or without braces */
function propertyName(p, c) {
	if (p.chars[p.i] !== '{') {
		const name = p.chars[p.i] || '';
		p.i += 1;
		return name;
	}
	const end = p.chars.indexOf('}', p.i);
	if (end < 0) throw goErr(p, `invalid character class range: \`\\${c}{\``);
	const name = p.chars.slice(p.i + 1, end).join('');
	p.i = end + 1;
	return name;
}

/* \pL, \p{Greek}, \P{^Lu} */
function unicodeClass(p, c, inClass) {
	let name = propertyName(p, c);
	let negate = c === 'P';
	if (name.startsWith('^')) {
		negate = !negate;
		name = name.slice(1);
	}
	const invalid = () => goErr(p, `invalid character class range: \`\\${c}{${name}}\``);
	if (name === 'Any') {
		if (negate) return inClass ? '' : '[^\\s\\S]';
		return inClass ? '\\u{0}-\\u{10ffff}' : '[\\s\\S]';
	}
	let prop;
	if (GENERAL_CATEGORIES.indexOf(name) >= 0) prop = name;
	else if (/^[A-Z][A-Za-z_]*$/.test(name)) prop = `Script=${name}`;
	else throw invalid();
	try {
		new RegExp(`\\p{${prop}}`, 'u');
	} catch {
		throw invalid();
	}
	return `\\${negate ? 'P' : 'p'}{${prop}}`;
}

/* \Q…\E */
function quoted(p, inClass) {
	if (inClass) throw new RegexError('js', '\\Q…\\E inside [ ] is not supported by the test mode');
	let lit = '';
	while (p.i < p.n && !(p.chars[p.i] === '\\' && p.chars[p.i + 1] === 'E')) {
		lit += hexEscape(p.chars[p.i].codePointAt(0));
		p.i++;
	}
	if (p.i < p.n) p.i += 2;
	// one literal per character: a repetition after \E applies to the last one, as in Go
	return lit;
}

/* \0, \12, \123: octal; \1 … \7 alone would be a backreference */
function octal(p, c) {
	let digits = c;
	while (digits.length < 3 && p.chars[p.i] >= '0' && p.chars[p.i] <= '7') {
		digits += p.chars[p.i];
		p.i++;
	}
	if (c !== '0' && digits.length === 1) throw goErr(p, `invalid escape sequence: \`\\${c}\``);
	return hexEscape(parseInt(digits, 8));
}

/* \s, \S, \b, \B, \A, \z and \d, \D, \w, \W; else undefined */
function classOrAssertion(p, c, inClass) {
	if ('dDwW'.indexOf(c) >= 0) return `\\${c}`;
	if (c === 's') return inClass ? rangesToClass(SPACE_RANGES) : `[${rangesToClass(SPACE_RANGES)}]`;
	if (c === 'S') return inClass ? rangesToClass(complement(SPACE_RANGES)) : `[^${rangesToClass(SPACE_RANGES)}]`;
	if ('bBAz'.indexOf(c) < 0) return undefined;
	if (inClass) throw goErr(p, `invalid escape sequence: \`\\${c}\``);
	return ASSERTIONS[c] || `\\${c}`;
}

/* at p.chars[p.i] === '\\'; returns the JavaScript text */
function readEscape(p, inClass) {
	const c = p.chars[p.i + 1];
	if (c === undefined) throw goErr(p, 'trailing backslash at end of expression');
	p.i += 2;
	const known = classOrAssertion(p, c, inClass);
	if (known !== undefined) return known;
	if (Object.hasOwn(CONTROL_CODES, c)) return hexEscape(CONTROL_CODES[c]);
	if (c === 'x') return hexCode(p);
	if (c === 'p' || c === 'P') return unicodeClass(p, c, inClass);
	if (c === 'Q') return quoted(p, inClass);
	if (c >= '0' && c <= '7') return octal(p, c);
	const cp = c.codePointAt(0);
	if (cp < 0x80 && !/[0-9A-Za-z]/.test(c)) return hexEscape(cp);
	throw goErr(p, `invalid escape sequence: \`\\${c}\``);
}

export { readEscape };
