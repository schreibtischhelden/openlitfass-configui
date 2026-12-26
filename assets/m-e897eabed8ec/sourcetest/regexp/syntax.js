/* Go's regexp/syntax: RE2 patterns translated to JavaScript. */
import { readClass } from './class.js';
import { RegexError } from './error.js';
import { readEscape } from './escape.js';
import { alternate, closeGroup, openGroup } from './group.js';
import { goErr, newParser, top } from './parser.js';

function emitRepeat(p, op) {
	if (!p.canRepeat) throw goErr(p, `missing argument to repetition operator: \`${op}\``);
	if (p.repeated) throw goErr(p, `invalid nested repetition operator: \`${op}\``);
	let lazy = false;
	if (p.chars[p.i] === '?') {
		lazy = true;
		p.i++;
	}
	if (top(p).flags.U) lazy = !lazy;
	p.out += op + (lazy ? '?' : '');
	p.repeated = true;
}

/* whether the last item can be repeated */
function item(p, canRepeat) {
	p.canRepeat = canRepeat;
	p.repeated = false;
}

/* {n}, {n,} or {n,m}; any other "{" is a character */
function brace(p) {
	const m = /^\{(\d+)(,(\d*))?\}/.exec(p.chars.slice(p.i, p.i + 16).join(''));
	if (!m) {
		p.out += '\\{';
		p.i++;
		item(p, true);
		return;
	}
	const min = Number(m[1]);
	const max = m[2] ? (m[3] === '' ? -1 : Number(m[3])) : min;
	if (min > 1000 || max > 1000 || (max >= 0 && max < min)) throw goErr(p, `invalid repeat count: \`${m[0]}\``);
	p.i += m[0].length;
	emitRepeat(p, m[0]);
}

/* one character outside escapes, classes, groups and repetitions */
function literal(p, c) {
	if (c === '}' || c === ']' || c === '/') p.out += `\\${c}`;
	else if (c === '.') p.out += top(p).flags.s ? '[\\s\\S]' : '[^\\n]';
	else p.out += c;
	p.i++;
	item(p, true);
}

/* reads the next item of the pattern */
function step(p) {
	const c = p.chars[p.i];
	switch (c) {
		case '\\':
			p.out += readEscape(p, false);
			item(p, true);
			break;
		case '[':
			p.out += readClass(p);
			item(p, true);
			break;
		case '(':
			openGroup(p);
			item(p, false);
			break;
		case ')':
			closeGroup(p);
			item(p, true);
			break;
		case '|':
			alternate(p);
			item(p, false);
			break;
		case '*':
		case '+':
		case '?':
			p.i++;
			emitRepeat(p, c);
			break;
		case '{':
			brace(p);
			break;
		default:
			literal(p, c);
	}
}

/* leading flags: i and m as RegExp flags, which every browser knows */
function leadingFlags(p) {
	const lead = /^\(\?([imsU]+)\)/.exec(p.src);
	if (!lead) return;
	Array.from(lead[1]).forEach((f) => {
		if (f === 'i' || f === 'm') p.globalFlags[f] = true;
		top(p).flags[f] = true;
	});
	p.i = lead[0].length;
}

/* Translates a Go regexp (RE2 syntax) into a JavaScript RegExp with the
   same matches: Go's ASCII-only \s, "." without \n, \z, \Q…\E, POSIX
   classes, \pL, octal and \x{…} escapes, (?flags) anywhere in the
   pattern. Named groups become plain groups; the names are returned.
   Throws RegexError for what Go rejects (lookaround, backreferences,
   nested repetition, …) and for what can't be translated. */
function translateRegexp(src) {
	const p = newParser(src);
	leadingFlags(p);
	while (p.i < p.n) step(p);
	if (p.stack.length > 1) throw goErr(p, `missing closing ): \`${src}\``);
	p.out += ')'.repeat(top(p).wraps.length);
	const flags = `u${p.globalFlags.i ? 'i' : ''}${p.globalFlags.m ? 'm' : ''}`;
	let re;
	try {
		re = new RegExp(p.out, flags);
	} catch (e) {
		throw new RegexError('js', `the test mode can’t evaluate this pattern (${e.message})`);
	}
	return { re: re, names: p.names };
}

export { translateRegexp };
