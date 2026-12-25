/* Go's regexp/syntax: RE2 patterns translated to JavaScript. */
import { RegexError } from './error.js';

const POSIX = {
	alnum: [
		[0x30, 0x39],
		[0x41, 0x5a],
		[0x61, 0x7a],
	],
	alpha: [
		[0x41, 0x5a],
		[0x61, 0x7a],
	],
	ascii: [[0x0, 0x7f]],
	blank: [
		[0x9, 0x9],
		[0x20, 0x20],
	],
	cntrl: [
		[0x0, 0x1f],
		[0x7f, 0x7f],
	],
	digit: [[0x30, 0x39]],
	graph: [[0x21, 0x7e]],
	lower: [[0x61, 0x7a]],
	print: [[0x20, 0x7e]],
	punct: [
		[0x21, 0x2f],
		[0x3a, 0x40],
		[0x5b, 0x60],
		[0x7b, 0x7e],
	],
	space: [
		[0x9, 0xd],
		[0x20, 0x20],
	],
	upper: [[0x41, 0x5a]],
	word: [
		[0x30, 0x39],
		[0x41, 0x5a],
		[0x5f, 0x5f],
		[0x61, 0x7a],
	],
	xdigit: [
		[0x30, 0x39],
		[0x41, 0x46],
		[0x61, 0x66],
	],
};
const SPACE_RANGES = [
	[0x9, 0xa],
	[0xc, 0xd],
	[0x20, 0x20],
]; // Go's \s: [\t\n\f\r ]
const GENERAL_CATEGORIES = [
	'L',
	'Lu',
	'Ll',
	'Lt',
	'Lm',
	'Lo',
	'M',
	'Mn',
	'Mc',
	'Me',
	'N',
	'Nd',
	'Nl',
	'No',
	'P',
	'Pc',
	'Pd',
	'Ps',
	'Pe',
	'Pi',
	'Pf',
	'Po',
	'S',
	'Sm',
	'Sc',
	'Sk',
	'So',
	'Z',
	'Zs',
	'Zl',
	'Zp',
	'C',
	'Cc',
	'Cf',
	'Co',
	'Cs',
];

function hexEscape(cp) {
	return `\\u{${cp.toString(16)}}`;
}

function rangesToClass(ranges) {
	return ranges.map((r) => (r[0] === r[1] ? hexEscape(r[0]) : `${hexEscape(r[0])}-${hexEscape(r[1])}`)).join('');
}

function complement(ranges) {
	const out = [];
	let next = 0;
	ranges.forEach((r) => {
		if (r[0] > next) out.push([next, r[0] - 1]);
		next = r[1] + 1;
	});
	if (next <= 0x10ffff) out.push([next, 0x10ffff]);
	return out;
}

let modifiersSupported = null;
function jsModifiers() {
	if (modifiersSupported === null) {
		try {
			/(?i:a)/;
			modifiersSupported = true;
		} catch {
			modifiersSupported = false;
		}
	}
	return modifiersSupported;
}

/* Translates a Go regexp (RE2 syntax) into a JavaScript RegExp with the
   same matches: Go's ASCII-only \s, "." without \n, \z, \Q…\E, POSIX
   classes, \pL, octal and \x{…} escapes, (?flags) anywhere in the
   pattern. Named groups become plain groups; the names are returned.
   Throws RegexError for what Go rejects (lookaround, backreferences,
   nested repetition, …) and for what can't be translated. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
function translateRegexp(src) {
	const chars = Array.from(src);
	const n = chars.length;
	let i = 0;
	let out = '';
	let groups = 0;
	const names = {};
	const globalFlags = { i: false, m: false };
	const stack = [{ flags: { i: false, m: false, s: false, U: false }, wraps: [] }];
	let canRepeat = false; // the last item can take a repetition operator
	let repeated = false; // the last item is a repetition

	const top = () => stack[stack.length - 1];
	const goErr = (msg) => new RegexError('go', `error parsing regexp: ${msg} in \`${src}\``);

	function readFlags(start) {
		// (?flags) or (?flags: ; returns [flags, closer, next index]
		let j = start;
		let neg = false;
		const set = {};
		for (; j < n; j++) {
			const c = chars[j];
			if (c === ')' || c === ':') return [set, c, j + 1];
			if (c === '-') {
				if (neg) break;
				neg = true;
				continue;
			}
			if ('imsU'.indexOf(c) < 0) break;
			set[c] = !neg;
		}
		throw goErr(`invalid or unsupported Perl syntax: \`${chars.slice(start - 2, Math.min(n, j + 1)).join('')}\``);
	}

	function modifierGroup(from, to) {
		let on = '';
		let off = '';
		['i', 'm'].forEach((f) => {
			if (to[f] && !from[f]) on += f;
			if (!to[f] && from[f]) off += f;
		});
		if (!on && !off) return '';
		if (!jsModifiers())
			throw new RegexError('js', `this browser can’t apply (?${on}${off ? `-${off}` : ''}) to part of a pattern`);
		return `(?${on}${off ? `-${off}` : ''}:`;
	}

	// biome-ignore lint/suspicious/noShadowRestrictedNames: a local helper for regular expression escapes, not the global
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	function escape(inClass) {
		// at chars[i] === '\\'; returns the JavaScript text, or a
		// { ranges } object inside classes
		const c = chars[i + 1];
		if (c === undefined) throw goErr('trailing backslash at end of expression');
		i += 2;
		switch (c) {
			case 'd':
			case 'D':
			case 'w':
			case 'W':
				return `\\${c}`;
			case 's':
				return inClass ? rangesToClass(SPACE_RANGES) : `[${rangesToClass(SPACE_RANGES)}]`;
			case 'S':
				return inClass ? rangesToClass(complement(SPACE_RANGES)) : `[^${rangesToClass(SPACE_RANGES)}]`;
			case 'b':
			case 'B':
				if (inClass) throw goErr(`invalid escape sequence: \`\\${c}\``);
				return `\\${c}`;
			case 'A':
				if (inClass) throw goErr('invalid escape sequence: `\\A`');
				return '(?<![\\s\\S])';
			case 'z':
				if (inClass) throw goErr('invalid escape sequence: `\\z`');
				return '(?![\\s\\S])';
			case 'a':
				return hexEscape(0x07);
			case 'f':
				return hexEscape(0x0c);
			case 't':
				return hexEscape(0x09);
			case 'n':
				return hexEscape(0x0a);
			case 'r':
				return hexEscape(0x0d);
			case 'v':
				return hexEscape(0x0b);
			case 'x': {
				if (chars[i] === '{') {
					const end = chars.indexOf('}', i);
					const hex = end < 0 ? '' : chars.slice(i + 1, end).join('');
					if (!/^[0-9a-fA-F]+$/.test(hex) || parseInt(hex, 16) > 0x10ffff)
						throw goErr(`invalid escape sequence: \`\\x{${hex}\``);
					i = end + 1;
					return hexEscape(parseInt(hex, 16));
				}
				const hex = chars.slice(i, i + 2).join('');
				if (!/^[0-9a-fA-F]{2}$/.test(hex)) throw goErr(`invalid escape sequence: \`\\x${hex}\``);
				i += 2;
				return hexEscape(parseInt(hex, 16));
			}
			case 'p':
			case 'P': {
				let name;
				if (chars[i] === '{') {
					const end = chars.indexOf('}', i);
					if (end < 0) throw goErr(`invalid character class range: \`\\${c}{\``);
					name = chars.slice(i + 1, end).join('');
					i = end + 1;
				} else {
					name = chars[i] || '';
					i += 1;
				}
				let negate = c === 'P';
				if (name.startsWith('^')) {
					negate = !negate;
					name = name.slice(1);
				}
				let prop;
				if (name === 'Any') prop = null;
				else if (GENERAL_CATEGORIES.indexOf(name) >= 0) prop = name;
				else if (/^[A-Z][A-Za-z_]*$/.test(name)) prop = `Script=${name}`;
				else throw goErr(`invalid character class range: \`\\${c}{${name}}\``);
				if (prop === null) {
					if (negate) return inClass ? '' : '[^\\s\\S]';
					return inClass ? '\\u{0}-\\u{10ffff}' : '[\\s\\S]';
				}
				try {
					new RegExp(`\\p{${prop}}`, 'u');
				} catch {
					throw goErr(`invalid character class range: \`\\${c}{${name}}\``);
				}
				return `\\${negate ? 'P' : 'p'}{${prop}}`;
			}
			case 'Q': {
				if (inClass) throw new RegexError('js', '\\Q…\\E inside [ ] is not supported by the test mode');
				let lit = '';
				while (i < n && !(chars[i] === '\\' && chars[i + 1] === 'E')) {
					lit += hexEscape(chars[i].codePointAt(0));
					i++;
				}
				if (i < n) i += 2;
				// one literal per character: a repetition after \E applies to the last one, as in Go
				return lit;
			}
			default:
				break;
		}
		if (c >= '0' && c <= '7') {
			// \0, \12, \123: octal; \1 … \7 alone would be a backreference
			let digits = c;
			while (digits.length < 3 && chars[i] >= '0' && chars[i] <= '7') {
				digits += chars[i];
				i++;
			}
			if (c !== '0' && digits.length === 1) throw goErr(`invalid escape sequence: \`\\${c}\``);
			return hexEscape(parseInt(digits, 8));
		}
		const cp = c.codePointAt(0);
		if (cp < 0x80 && !/[0-9A-Za-z]/.test(c)) return hexEscape(cp);
		throw goErr(`invalid escape sequence: \`\\${c}\``);
	}

	function classAtom(j) {
		// one item of a class at chars[j]: { text, cp (single characters only), next }
		const c = chars[j];
		if (c === '[' && chars[j + 1] === ':') {
			const end = chars.indexOf(']', j);
			const m = /^\[:(\^?)([a-z]+):\]$/.exec(chars.slice(j, end + 1).join(''));
			if (m && POSIX[m[2]]) return { text: rangesToClass(m[1] ? complement(POSIX[m[2]]) : POSIX[m[2]]), next: end + 1 };
			if (m) throw goErr(`invalid character class range: \`[:${m[1]}${m[2]}:]\``);
		}
		if (c === '\\') {
			i = j;
			const text = escape(true);
			const single = /^\\u\{([0-9a-f]+)\}$/.exec(text);
			return { text: text, cp: single ? parseInt(single[1], 16) : undefined, next: i };
		}
		const cp = c.codePointAt(0);
		return { text: hexEscape(cp), cp: cp, next: j + 1 };
	}

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	function charClass() {
		// at chars[i] === '['
		const start = i;
		let j = i + 1;
		let body = '';
		let negated = false;
		if (chars[j] === '^') {
			negated = true;
			j++;
		}
		let firstItem = true;
		for (;;) {
			if (j >= n) throw goErr(`missing closing ]: \`${chars.slice(start).join('')}\``);
			if (chars[j] === ']' && !firstItem) {
				j++;
				break;
			}
			firstItem = false;
			const a = classAtom(j);
			j = a.next;
			if (a.cp !== undefined && chars[j] === '-' && j + 1 < n && chars[j + 1] !== ']') {
				const b = classAtom(j + 1);
				if (b.cp === undefined || b.cp < a.cp)
					throw goErr(`invalid character class range: \`${chars.slice(j - 1, b.next).join('')}\``);
				body += `${a.text}-${b.text}`;
				j = b.next;
			} else {
				body += a.text;
			}
		}
		i = j;
		return `[${negated ? '^' : ''}${body}]`;
	}

	function emitRepeat(op) {
		if (!canRepeat) throw goErr(`missing argument to repetition operator: \`${op}\``);
		if (repeated) throw goErr(`invalid nested repetition operator: \`${op}\``);
		let lazy = false;
		if (chars[i] === '?') {
			lazy = true;
			i++;
		}
		if (top().flags.U) lazy = !lazy;
		out += op + (lazy ? '?' : '');
		repeated = true;
	}

	const lead = /^\(\?([imsU]+)\)/.exec(src);
	if (lead) {
		// leading flags: i and m as RegExp flags, which every browser knows
		Array.from(lead[1]).forEach((f) => {
			if (f === 'i' || f === 'm') globalFlags[f] = true;
			top().flags[f] = true;
		});
		i = lead[0].length;
	}

	while (i < n) {
		const c = chars[i];
		if (c === '\\') {
			out += escape(false);
			canRepeat = true;
			repeated = false;
			continue;
		}
		if (c === '[') {
			out += charClass();
			canRepeat = true;
			repeated = false;
			continue;
		}
		if (c === '(') {
			if (chars[i + 1] === '?') {
				const rest = chars.slice(i + 2, i + 4).join('');
				if (rest.startsWith('P<') || (rest.startsWith('<') && rest !== '<=' && rest !== '<!')) {
					const start = i + 2 + (rest.startsWith('P') ? 2 : 1);
					const end = chars.indexOf('>', start);
					const name = end < 0 ? '' : chars.slice(start, end).join('');
					if (!/^[A-Za-z0-9_]+$/.test(name))
						throw goErr(`invalid named capture: \`${chars.slice(i, end + 1).join('')}\``);
					if (name in names) throw goErr(`duplicate capture group name: \`${name}\``);
					groups++;
					names[name] = groups;
					stack.push({ flags: Object.assign({}, top().flags), wraps: [] });
					out += '(';
					i = end + 1;
				} else if (rest.startsWith(':')) {
					stack.push({ flags: Object.assign({}, top().flags), wraps: [] });
					out += '(?:';
					i += 3;
				} else {
					if (/^[=!>]|^<[=!]/.test(rest)) throw goErr(`invalid or unsupported Perl syntax: \`(?${rest}\``);
					const [set, closer, next] = readFlags(i + 2);
					const flags = Object.assign({}, top().flags, set);
					if (closer === ':') {
						const mod = modifierGroup(top().flags, flags);
						stack.push({ flags: flags, wraps: [] });
						out += mod || '(?:';
						if (mod) top().modifier = true;
					} else {
						// (?flags): from here to the end of the group
						const mod = modifierGroup(top().flags, flags);
						top().flags = flags;
						if (mod) {
							top().wraps.push(mod);
							out += mod;
						}
						i = next;
						canRepeat = false;
						repeated = false;
						continue;
					}
					i = next;
				}
			} else {
				groups++;
				stack.push({ flags: Object.assign({}, top().flags), wraps: [] });
				out += '(';
				i++;
			}
			canRepeat = false;
			repeated = false;
			continue;
		}
		if (c === ')') {
			if (stack.length === 1) throw goErr(`unexpected ): \`${src}\``);
			out += `${')'.repeat(top().wraps.length)})`;
			stack.pop();
			i++;
			canRepeat = true;
			repeated = false;
			continue;
		}
		if (c === '|') {
			const wraps = top().wraps;
			out += `${')'.repeat(wraps.length)}|${wraps.join('')}`;
			i++;
			canRepeat = false;
			repeated = false;
			continue;
		}
		if (c === '*' || c === '+' || c === '?') {
			i++;
			emitRepeat(c);
			continue;
		}
		if (c === '{') {
			const m = /^\{(\d+)(,(\d*))?\}/.exec(chars.slice(i, i + 16).join(''));
			if (m) {
				const min = Number(m[1]);
				const max = m[2] ? (m[3] === '' ? -1 : Number(m[3])) : min;
				if (min > 1000 || max > 1000 || (max >= 0 && max < min)) throw goErr(`invalid repeat count: \`${m[0]}\``);
				i += m[0].length;
				emitRepeat(m[0]);
				continue;
			}
			out += '\\{';
			i++;
			canRepeat = true;
			repeated = false;
			continue;
		}
		if (c === '}' || c === ']') {
			out += `\\${c}`;
		} else if (c === '.') {
			out += top().flags.s ? '[\\s\\S]' : '[^\\n]';
		} else if (c === '^' || c === '$') {
			out += c;
		} else if (c === '/') {
			out += '\\/';
		} else {
			out += c;
		}
		i++;
		canRepeat = true;
		repeated = false;
	}
	if (stack.length > 1) throw goErr(`missing closing ): \`${src}\``);
	out += ')'.repeat(top().wraps.length);
	const flags = `u${globalFlags.i ? 'i' : ''}${globalFlags.m ? 'm' : ''}`;
	let re;
	try {
		re = new RegExp(out, flags);
	} catch (e) {
		throw new RegexError('js', `the test mode can’t evaluate this pattern (${e.message})`);
	}
	return { re: re, names: names };
}

export { translateRegexp };
