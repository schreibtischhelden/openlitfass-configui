// biome-ignore-all lint/style/noExcessiveLinesPerFile: split in #114
/* openLitfass config: test mode for sources. Runs a source configuration
   against a pasted sample of what the source's URL returns (an HTML page, a
   JSON response, an RSS feed or an iCalendar file) and reports what
   itemSelector, extract, the paths, the mapping and the filters make of it.
   Nothing is fetched.

   The core does this in Go (internal/htmlsel, internal/mapping,
   internal/sources: generic_html.go, generic_json.go, generic_rss.go,
   ical.go, filter.go). This file re-implements those rules, including the
   parts where Go and JavaScript differ: RE2 regex syntax, Go time layouts,
   Go's number formatting and HTML entity decoding. tests/ checks it against
   the core's Go code (scripts/test.sh). Not re-implemented: the expansion
   of iCalendar RRULEs (only the first date is shown), the split of a mapped
   event over several days into its opening days (only the first day is
   shown), opening_hours and the requests of "steps" and "forEach".

   Needs a browser DOM (DOMParser). */

const DEFAULT_TZ = 'Europe/Berlin';

/* ---------- Go string helpers ---------- */

// unicode.IsSpace
const GO_SPACE =
	'\t\n\v\f\r \u0085\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000';
const GO_SPACE_RUN = new RegExp(`[${GO_SPACE}]+`, 'u');

function trimSet(s, set, left, right) {
	let a = 0;
	let b = s.length;
	if (left !== false) while (a < b && set.indexOf(s[a]) >= 0) a++;
	if (right !== false) while (b > a && set.indexOf(s[b - 1]) >= 0) b--;
	return s.slice(a, b);
}

function trimSpace(s) {
	return trimSet(s, GO_SPACE);
}

function fields(s) {
	return s.split(new RegExp(GO_SPACE_RUN.source, 'gu')).filter(Boolean);
}

function utf8Length(s) {
	let n = 0;
	for (const ch of s) {
		const cp = ch.codePointAt(0);
		n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
	}
	return n;
}

function equalFold(a, b) {
	return a === b || a.toLowerCase() === b.toLowerCase() || a.toUpperCase() === b.toUpperCase();
}

/* ---------- RE2 (Go regexp) to JavaScript ---------- */

class RegexError extends Error {
	/* kind "go": Go rejects the pattern as well; "js": Go accepts it, but
	   the test mode can't evaluate it */
	constructor(kind, message) {
		super(message);
		this.kind = kind;
	}
}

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

const regexCache = new Map();

/* compiles a Go regexp; returns { re, names } or { error: RegexError } */
function goRegexp(src) {
	if (regexCache.has(src)) return regexCache.get(src);
	let result;
	try {
		result = translateRegexp(src);
	} catch (e) {
		if (!(e instanceof RegexError)) throw e;
		result = { error: e };
	}
	if (regexCache.size > 500) regexCache.clear();
	regexCache.set(src, result);
	return result;
}

function mustRegexp(src) {
	const r = goRegexp(src);
	if (r.error) throw r.error;
	return r;
}

function matchString(rx, s) {
	return rx.re.test(s);
}

/* mapping.RegexValue */
function regexValue(rx, s) {
	const m = rx.re.exec(s);
	if (!m) return '';
	const idx = rx.names.value;
	if (idx > 0) return m[idx] === undefined ? '' : m[idx];
	if (m.length === 1) return m[0];
	const parts = [];
	for (let k = 1; k < m.length; k++) {
		const g = trimSpace(m[k] === undefined ? '' : m[k]);
		if (g !== '') parts.push(g);
	}
	return parts.join(' ');
}

function replaceAll(rx, s, repl) {
	const re = new RegExp(rx.re.source, `${rx.re.flags}g`);
	return s.replace(re, repl);
}

/* ---------- html.UnescapeString ---------- */

// Windows-1252 for &#128; … &#159; (golang.org/x/net/html and html)
const REPLACEMENT_TABLE = [
	0x20ac, 0x81, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x8d, 0x017d,
	0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x9d,
	0x017e, 0x0178,
];
let decoder = null;
const entityCache = new Map();

function decodeEntity(text) {
	// text: "&name;" or "&name"; returns the decoded string or null
	if (entityCache.has(text)) return entityCache.get(text);
	if (!decoder) decoder = document.createElement('textarea');
	decoder.innerHTML = text;
	const v = decoder.value === text ? null : decoder.value;
	entityCache.set(text, v);
	return v;
}

function unescapeHTML(s) {
	if (s.indexOf('&') < 0) return s;
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	return s.replace(/&(#[xX]?)?([0-9A-Za-z]*);?/g, (all, num, name) => {
		if (num) {
			const hex = num.length === 2;
			const digits = (hex ? /^[0-9A-Fa-f]*/ : /^[0-9]*/).exec(name)[0];
			if (!digits) return all;
			let cp = parseInt(digits, hex ? 16 : 10);
			if (cp >= 0x80 && cp <= 0x9f) cp = REPLACEMENT_TABLE[cp - 0x80];
			else if (cp === 0 || (cp >= 0xd800 && cp <= 0xdfff) || cp > 0x10ffff) cp = 0xfffd;
			const used = `&${num}${digits}${all.endsWith(';') && name === digits ? ';' : ''}`;
			return String.fromCodePoint(cp) + all.slice(used.length);
		}
		if (!name) return all;
		if (all.endsWith(';')) {
			const v = decodeEntity(`&${name};`);
			if (v !== null) return v;
		}
		// legacy names without ";" (at most 6 letters), longest first
		for (let j = Math.min(name.length, 6); j > 1; j--) {
			const v = decodeEntity(`&${name.slice(0, j)}`);
			if (v !== null) return v + all.slice(1 + j);
		}
		return all;
	});
}

/* ---------- mapping/text.go ---------- */

const MAX_DESCRIPTION_RUNES = 1200;
let TEXT_RE = null;

function textRegexps() {
	if (!TEXT_RE) {
		TEXT_RE = {
			blockEnd: mustRegexp('(?i)<\\s*(/p|/div|/li|/h[1-6]|/tr|/ul|/ol|/blockquote)\\s*>'),
			lineBreak: mustRegexp('(?i)<\\s*br\\s*/?\\s*>'),
			looksHTML: mustRegexp('(?i)<\\s*/?\\s*(p|br|div|li|ul|ol|h[1-6]|strong|em|b|i|a|span|tr|td|blockquote)\\b[^>]*>'),
			tag: mustRegexp('<[^>]*>'),
			spaces: mustRegexp('[ \\t\\f\\v\\x{00A0}]+'),
			blankLines: mustRegexp('\\n\\s*\\n\\s*\\n+'),
			placeholder: mustRegexp('\\{([^{}]+)\\}'),
			emptySep: mustRegexp('\\s*,(\\s*,)+'),
			multiSpace: mustRegexp('\\s{2,}'),
			germanMonth: mustRegexp(
				'(?i)\\b(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\\b\\.?',
			),
		};
	}
	return TEXT_RE;
}

function stripInvisible(s) {
	// biome-ignore lint/suspicious/noMisleadingCharacterClass: the joiners are removed one by one, on purpose
	return s.replace(/[\u00ad\u200b\u200c\u200d\u2060\ufeff]/g, '');
}

function cleanText(s) {
	if (s === '') return s;
	const R = textRegexps();
	s = replaceAll(R.tag, s, ' ');
	s = unescapeHTML(s);
	s = stripInvisible(s);
	s = replaceAll(R.spaces, s, ' ');
	return trimSpace(fields(s).join(' '));
}

function truncateRunes(s, limit) {
	const runes = Array.from(s);
	if (runes.length <= limit) return s;
	let cut = runes.slice(0, limit).join('');
	const idx = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'));
	if (idx >= 0 && utf8Length(cut.slice(0, idx)) > Math.floor(limit / 2)) cut = cut.slice(0, idx);
	return `${trimSet(cut, ' \n,;:.-–', false, true)} …`;
}

function cleanMultiline(s) {
	if (s === '') return s;
	const R = textRegexps();
	s = s.split('\r\n').join('\n');
	if (matchString(R.looksHTML, s)) {
		s = s.split('\n').join(' ');
		s = replaceAll(R.blockEnd, s, '\n\n');
		s = replaceAll(R.lineBreak, s, '\n');
	}
	s = replaceAll(R.tag, s, ' ');
	s = unescapeHTML(s);
	s = stripInvisible(s);
	s = replaceAll(R.spaces, s, ' ');
	s = s.split('\n').map(trimSpace).join('\n');
	s = replaceAll(R.blankLines, s, '\n\n');
	s = trimSpace(s);
	return truncateRunes(s, MAX_DESCRIPTION_RUNES);
}

/* ---------- mapping/path.go ---------- */

/* json.Number: a number from a JSON sample, kept as its text like the
   core's mapping.DecodeJSON (UseNumber), so an id such as 1234567 stays
   "1234567" and ids beyond 2^53 keep their digits. */
class JSONNumber {
	constructor(text) {
		this.text = text;
	}
	toString() {
		return this.text;
	}
	toJSON() {
		return typeof JSON.rawJSON === 'function' ? JSON.rawJSON(this.text) : Number(this.text);
	}
}

/* JSON.parse that keeps numbers as JSONNumber; where the browser doesn't
   pass the source text to the reviver, the number as JS writes it. */
function parseJSONKeepNumbers(text) {
	return JSON.parse(text, (_key, value, context) => {
		if (typeof value !== 'number') return value;
		return new JSONNumber(context && typeof context.source === 'string' ? context.source : String(value));
	});
}

function isMap(v) {
	return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof JSONNumber);
}

/* Go's fmt %v of a float64 ("1.234567e+06", "0.5", "1e-05") */
function formatFloat(f) {
	if (Number.isNaN(f)) return 'NaN';
	if (f === Infinity) return '+Inf';
	if (f === -Infinity) return '-Inf';
	if (f === 0) return Object.is(f, -0) ? '-0' : '0';
	const [mant, e] = Math.abs(f).toExponential().split('e');
	const exp = Number(e);
	const digits = mant.replace('.', '');
	const sign = f < 0 ? '-' : '';
	const nd = digits.length;
	const dp = exp + 1;
	let eprec = 6;
	if (eprec > nd && nd >= dp) eprec = nd;
	if (exp < -4 || exp >= eprec) {
		const m = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
		return `${sign + m}e${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
	}
	if (dp <= 0) return `${sign}0.${'0'.repeat(-dp)}${digits}`;
	if (dp >= nd) return sign + digits + '0'.repeat(dp - nd);
	return `${sign + digits.slice(0, dp)}.${digits.slice(dp)}`;
}

/* fmt.Sprintf("%v", v) for values from encoding/json */
function formatV(v) {
	if (v === null || v === undefined) return '<nil>';
	if (typeof v === 'string') return v;
	if (typeof v === 'number') return formatFloat(v);
	if (v instanceof JSONNumber) return v.text;
	if (typeof v === 'boolean') return String(v);
	if (Array.isArray(v)) return `[${v.map((x) => formatV(x)).join(' ')}]`;
	const keys = Object.keys(v).sort();
	return `map[${keys.map((k) => `${k}:${formatV(v[k])}`).join(' ')}]`;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function getPath(node, path) {
	if (path === '') return node === null || node === undefined ? undefined : node;
	let cur = node;
	const parts = path.split('.');
	for (let k = 0; k < parts.length; k++) {
		const p = parts[k];
		if (isMap(cur)) {
			if (!Object.hasOwn(cur, p)) return undefined;
			cur = cur[p];
		} else if (Array.isArray(cur)) {
			if (!/^[+-]?\d+$/.test(p)) return undefined;
			const idx = Number(p);
			if (idx < 0 || idx >= cur.length) return undefined;
			cur = cur[idx];
		} else {
			return undefined;
		}
	}
	return cur === null ? undefined : cur;
}

function getString(node, path) {
	const v = getPath(node, path);
	return v === undefined ? '' : formatV(v);
}

/* the names strconv.ParseFloat reads: "nan" without a sign, "inf" and
   "infinity" with or without one, in any case; else undefined */
function goSpecialFloat(s) {
	const m = /^(?:nan|([+-]?)inf(?:inity)?)$/i.exec(s);
	if (!m) return undefined;
	return m[1] === undefined ? NaN : m[1] === '-' ? -Infinity : Infinity;
}

/* strconv.ParseFloat; 0 for what it rejects, but ±Infinity beyond the
   float64 range */
function parseGoFloat(s) {
	const special = goSpecialFloat(s);
	if (special !== undefined) return special;
	if (GO_HEX_FLOAT.test(s)) return goParseFloat(s);
	const t = s.toLowerCase();
	if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t)) return 0;
	return Number(s);
}

function getFloat(node, path) {
	const v = getPath(node, path);
	if (typeof v === 'number') return v;
	if (v instanceof JSONNumber) return Number(v.text);
	if (typeof v === 'string') return parseGoFloat(trimSpace(v).replace(',', '.'));
	return 0;
}

function getBool(node, path) {
	const v = getPath(node, path);
	if (typeof v === 'boolean') return v;
	if (typeof v === 'number') return v !== 0;
	if (v instanceof JSONNumber) {
		const f = Number(v.text); // Go: Float64() fails beyond the float64 range
		return Number.isFinite(f) && f !== 0;
	}
	if (typeof v === 'string') return ['1', 't', 'T', 'TRUE', 'true', 'True'].indexOf(trimSpace(v)) >= 0;
	return false;
}

/* ---------- Go time layouts (time/format.go) ---------- */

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

/* ---------- time zones ---------- */

const dtfCache = new Map();

function dtf(tz) {
	if (!dtfCache.has(tz)) {
		dtfCache.set(
			tz,
			new Intl.DateTimeFormat('en-US', {
				timeZone: tz,
				hourCycle: 'h23',
				era: 'short',
				year: 'numeric',
				month: 'numeric',
				day: 'numeric',
				hour: 'numeric',
				minute: 'numeric',
				second: 'numeric',
			}),
		);
	}
	return dtfCache.get(tz);
}

function validTimeZone(tz) {
	try {
		dtf(tz);
		return true;
	} catch {
		return false;
	}
}

function utcMs(w) {
	const d = new Date(0);
	d.setUTCFullYear(w.year, w.month - 1, w.day);
	d.setUTCHours(w.hour || 0, w.min || 0, w.sec || 0, 0);
	return d.getTime();
}

/* the wall clock of instant ms in tz */
function wallAt(ms, tz) {
	const parts = {};
	dtf(tz)
		.formatToParts(new Date(Math.floor(ms / 1000) * 1000))
		.forEach((p) => {
			parts[p.type] = p.value;
		});
	let year = Number(parts.year);
	if (/^B/.test(parts.era)) year = 1 - year;
	return {
		year: year,
		month: Number(parts.month),
		day: Number(parts.day),
		hour: Number(parts.hour) % 24,
		min: Number(parts.minute),
		sec: Number(parts.second),
	};
}

function offsetAt(ms, tz) {
	const s = Math.floor(ms / 1000) * 1000;
	return utcMs(wallAt(s, tz)) - s;
}

/* time.Date(…, loc): Go's choice of offset, also in DST gaps and overlaps */
function wallToInstant(w, tz) {
	const unix = utcMs(w);
	let offset = offsetAt(unix, tz);
	if (offset !== 0) {
		const utc = unix - offset;
		const other = offsetAt(utc, tz);
		if (other !== offset) offset = other;
	}
	return unix - offset + (w.nsec || 0) / 1e6;
}

// zone abbreviations Go knows from the tz database of the instance zone
/** @type {[RegExp, Record<string, number>][]} */
const ZONE_NAMES = [
	[
		/^Europe\/(Berlin|Vienna|Zurich|Amsterdam|Brussels|Paris|Rome|Madrid|Prague|Warsaw|Copenhagen|Oslo|Stockholm|Luxembourg|Budapest|Bratislava|Ljubljana|Zagreb|Belgrade|Monaco|Malta|Andorra|Vaduz|San_Marino|Vatican|Gibraltar|Tirane|Sarajevo|Skopje|Podgorica|Busingen)$/,
		{ CET: 3600, CEST: 7200 },
	],
	[/^Europe\/London$/, { GMT: 0, BST: 3600 }],
	[/^Europe\/Dublin$/, { GMT: 0, IST: 3600 }],
	[/^(Europe\/Lisbon|Atlantic\/Canary|Atlantic\/Madeira)$/, { WET: 0, WEST: 3600 }],
	[
		/^Europe\/(Helsinki|Athens|Bucharest|Sofia|Riga|Tallinn|Vilnius|Kiev|Kyiv|Chisinau|Mariehamn)$/,
		{ EET: 7200, EEST: 10800 },
	],
	[/^(UTC|Etc\/UTC)$/, { UTC: 0 }],
];

function zoneNameOffset(name, tz) {
	for (const [re, names] of ZONE_NAMES) {
		if (re.test(tz) && name in names) return names[name];
	}
	return null;
}

/* the instant (ms since 1970) of a parsed value; values without a zone are
   wall clock times in tz */
function toInstant(parsed, tz) {
	const w = parsed.wall;
	const z = parsed.zone;
	const frac = (w.nsec || 0) / 1e6;
	if (!z) return wallToInstant(w, tz);
	if (z.utc) return utcMs(w) + frac;
	if ('offset' in z) return utcMs(w) - z.offset * 1000 + frac;
	// An abbreviation the zone doesn't know gets a made-up location, and
	// Go keeps the time as UTC: "10:00 GMT+2" and "10:00 EST" are 10:00 UTC.
	const offset = zoneNameOffset(z.name, tz);
	return utcMs(w) - (offset || 0) * 1000 + frac;
}

function pad(v, len) {
	return String(v).padStart(len, '0');
}

/* model.LocalParts */
function localParts(ms, tz) {
	const w = wallAt(ms, tz);
	return [`${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`, `${pad(w.hour, 2)}:${pad(w.min, 2)}`];
}

function addDate(ms, tz, years, months, days) {
	const w = wallAt(ms, tz);
	const frac = ms - Math.floor(ms / 1000) * 1000;
	return wallToInstant(
		{
			year: w.year + years,
			month: w.month + months,
			day: w.day + days,
			hour: w.hour,
			min: w.min,
			sec: w.sec,
			nsec: frac * 1e6,
		},
		tz,
	);
}

function normalizedWall(w) {
	const d = new Date(utcMs(w));
	return {
		year: d.getUTCFullYear(),
		month: d.getUTCMonth() + 1,
		day: d.getUTCDate(),
		hour: d.getUTCHours(),
		min: d.getUTCMinutes(),
		sec: d.getUTCSeconds(),
		nsec: w.nsec,
	};
}

/* mapping.inferYear */
function inferYear(parsed, tz, nowMs) {
	const w = parsed.zone ? wallAt(toInstant(parsed, tz), tz) : parsed.wall;
	const y = wallAt(nowMs, tz).year;
	let d = wallToInstant({ year: y, month: w.month, day: w.day, hour: w.hour, min: w.min, sec: w.sec, nsec: 0 }, tz);
	if (d < addDate(nowMs, tz, 0, -1, 0)) d = addDate(d, tz, 1, 0, 0);
	return d;
}

function resolveLayout(name) {
	switch (name) {
		case '':
		case 'RFC3339':
			return '2006-01-02T15:04:05Z07:00';
		case 'RFC1123Z':
			return 'Mon, 02 Jan 2006 15:04:05 -0700';
		case 'RFC1123':
			return 'Mon, 02 Jan 2006 15:04:05 MST';
		default:
			return name;
	}
}

function layoutHasClock(layout) {
	return (
		layout.indexOf('15') >= 0 || layout.indexOf('03') >= 0 || layout.indexOf('3:04') >= 0 || layout.indexOf(':04') >= 0
	);
}

const GERMAN_MONTHS = {
	januar: 'Jan',
	jänner: 'Jan',
	jan: 'Jan',
	februar: 'Feb',
	feb: 'Feb',
	märz: 'Mar',
	maerz: 'Mar',
	mär: 'Mar',
	mrz: 'Mar',
	april: 'Apr',
	apr: 'Apr',
	mai: 'May',
	juni: 'Jun',
	jun: 'Jun',
	juli: 'Jul',
	jul: 'Jul',
	august: 'Aug',
	aug: 'Aug',
	september: 'Sep',
	sept: 'Sep',
	sep: 'Sep',
	oktober: 'Oct',
	okt: 'Oct',
	november: 'Nov',
	nov: 'Nov',
	dezember: 'Dec',
	dez: 'Dec',
};

function germanMonthsToEnglish(s) {
	return replaceAll(textRegexps().germanMonth, s, (m) => {
		const key = m.replace(/\.$/, '').toLowerCase();
		return GERMAN_MONTHS[key] || m;
	});
}

/* ---------- mapping/rules.go ---------- */

function renderTemplate(item, tmpl) {
	const R = textRegexps();
	let s = replaceAll(R.placeholder, tmpl, (m) => {
		const alts = m.slice(1, -1).split('|');
		for (let k = 0; k < alts.length; k++) {
			const v = trimSpace(getString(item, trimSpace(alts[k])));
			if (v !== '') return v;
		}
		return '';
	});
	s = replaceAll(R.multiSpace, s, ' ');
	s = replaceAll(R.emptySep, s, ',');
	s = s.split(' ,').join(',');
	return trimSet(s, ' ,');
}

function regexNote(field, what, rx) {
	return rx.error.kind === 'go'
		? `${field}: the ${what} is invalid in Go, the core ignores it (${rx.error.message}).`
		: `${field}: ${rx.error.message}; the result may differ from the core.`;
}

function resolveString(item, rule, field, notes) {
	let s = '';
	if (rule.path) s = getString(item, rule.path);
	else if (rule.template) s = renderTemplate(item, rule.template);
	if (rule.regex && s !== '') {
		const rx = goRegexp(rule.regex);
		if (rx.error) notes.push(regexNote(field, 'regex', rx));
		else s = regexValue(rx, s);
	}
	if (s === '') s = rule.default || '';
	return s;
}

function resolveTime(item, rule, field, ctx, notes) {
	const s = trimSpace(resolveString(item, rule, field, notes));
	if (s === '') return null;
	const layouts = String(rule.format || '').split('|');
	for (let k = 0; k < layouts.length; k++) {
		const layout = resolveLayout(trimSpace(layouts[k]));
		const input = layout.indexOf('Jan') >= 0 ? germanMonthsToEnglish(s) : s;
		const parsed = parseLayout(layout, input);
		if (parsed.error) continue;
		let ms = toInstant(parsed, ctx.tz);
		if (layout.indexOf('2006') < 0 && layout.indexOf('06') < 0) ms = inferYear(parsed, ctx.tz, ctx.now);
		return { ms: ms, clock: layoutHasClock(layout) };
	}
	notes.push(
		field +
			': “' +
			s +
			'” matches none of the formats ' +
			layouts.map((l) => `“${resolveLayout(trimSpace(l))}”`).join(', ') +
			'.',
	);
	return null;
}

/* mapping.PriceRule.resolve: freePath takes precedence over every amount;
   where it resolves and isn't true, a free result becomes "price unknown" */
function resolvePrice(item, r, notes) {
	r = r || {};
	if (r.freePath && getBool(item, r.freePath)) return { free: true, amount: null };
	const p = r.advancePath || r.doorPath ? resolveLabelledPrice(item, r, notes) : resolveAmountPrice(item, r, notes);
	if (p.free && r.freePath && getPath(item, r.freePath) !== undefined) return { free: false, amount: null };
	return p;
}

/* mapping.PriceRule.resolveAmount: the price without a kind */
function resolveAmountPrice(item, r, notes) {
	const unknown = { free: false, amount: null };
	if (r.amountRegex && r.amountPath) {
		const rx = goRegexp(r.amountRegex);
		if (rx.error) {
			notes.push(regexNote('price', 'amount regex', rx));
			return unknown;
		}
		const v = regexValue(rx, getString(item, r.amountPath));
		if (v === '') return r.unknownIfMissing ? unknown : { free: true, amount: null };
		return amountPrice(parseGoFloat(v.replace(',', '.')));
	}
	if (r.unknownIfMissing && r.amountPath && getString(item, r.amountPath) === '') return unknown;
	if (!r.amountPath) return { free: true, amount: null };
	return amountPrice(getFloat(item, r.amountPath));
}

/* mapping.amountPrice: 0 is free, a non-finite number is no amount (unknown) */
function amountPrice(amount) {
	if (!Number.isFinite(amount)) return { free: false, amount: null };
	if (amount === 0) return { free: true, amount: null };
	return { free: false, amount: amount };
}

/* mapping.PriceRule.resolveLabelled: advance (Vorverkauf) and door (Abendkasse) win over amountPath */
function resolveLabelledPrice(item, r, notes) {
	const adv = labelledAmount(item, r.advancePath, r.advanceRegex, 'advance', notes);
	const door = labelledAmount(item, r.doorPath, r.doorRegex, 'door', notes);
	const p = { free: false, amount: null };
	if (adv > 0) p.advance = adv;
	if (door > 0) p.door = door;
	if (p.advance !== undefined || p.door !== undefined) return p;
	if (adv === 0 || door === 0) return { free: true, amount: null };
	if (r.unknownIfMissing || adv === null || door === null) return { free: false, amount: null };
	return { free: true, amount: null };
}

/* mapping.labelledAmount; undefined = not found, null = a non-finite
   number, which is no amount but makes the price unknown */
function labelledAmount(item, path, regex, kind, notes) {
	if (!path) return undefined;
	let v;
	if (regex) {
		const rx = goRegexp(regex);
		if (rx.error) {
			notes.push(regexNote('price', `${kind} regex`, rx));
			return undefined;
		}
		const s = trimSpace(regexValue(rx, getString(item, path)));
		if (s === '') return undefined;
		v = parseAmountText(s);
		if (v === undefined) v = 0; // "frei"
	} else {
		const raw = getPath(item, path);
		if (typeof raw === 'number') v = raw;
		else if (raw instanceof JSONNumber) v = Number(raw.text);
		else if (typeof raw === 'string') v = parseAmountText(raw);
	}
	return v === undefined || Number.isFinite(v) ? v : null;
}

/* mapping.parseAmountText: strconv.ParseFloat without hex floats and separators; undefined for what it rejects */
function parseAmountText(s) {
	const t = trimSpace(s);
	if (/[xX_]/.test(t)) return undefined;
	const u = t.replace(',', '.').toLowerCase();
	const special = goSpecialFloat(u);
	if (special !== undefined) return special;
	if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(u)) return undefined;
	return Number(u);
}

function resolveBool(item, r) {
	if (!r?.path) return false;
	if (r.equals) {
		const v = trimSpace(getString(item, r.path));
		return (
			v !== '' &&
			String(r.equals)
				.split('|')
				.some((want) => equalFold(v, trimSpace(want)))
		);
	}
	return getBool(item, r.path);
}

const BAD_ESCAPE = /%(?![0-9a-fA-F]{2})/;

// the host part of a URL as Go's url.Parse accepts it: an optional
// numeric port, no ASCII character that would need escaping
function validHost(host) {
	if (host[0] === '[') {
		const end = host.lastIndexOf(']');
		if (end < 0 || !/^(:\d*)?$/.test(host.slice(end + 1))) return false;
	} else {
		const colon = host.lastIndexOf(':');
		if (colon >= 0 && !/^:\d*$/.test(host.slice(colon))) return false;
	}
	return !/[\0-\x7f]/.test(host.replace(/[A-Za-z0-9\-._~!$&'()*+,;=:[\]<>"]|%25|%[89a-fA-F][0-9a-fA-F]/g, ''));
}

/* textclean.SafeURL: the value, trimmed, if it is an absolute http or
   https URL with a host and without userinfo, or a mailto address where
   allowed; else ''. Follows what Go's url.Parse rejects closely, not in
   every detail. */
function safeURL(raw, allowMailto) {
	const s = trimSpace(raw);
	if (s === '' || GO_SPACE_RUN.test(s) || /\p{Cc}/u.test(s)) return '';
	const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/.exec(s);
	if (!m) return '';
	const scheme = m[1].toLowerCase();
	let rest = m[2];
	const hash = rest.indexOf('#');
	if (hash >= 0) {
		if (BAD_ESCAPE.test(rest.slice(hash + 1))) return '';
		rest = rest.slice(0, hash);
	}
	const query = rest.indexOf('?');
	if (query >= 0) rest = rest.slice(0, query);
	if (scheme === 'mailto') return allowMailto && rest !== '' && rest[0] !== '/' ? s : '';
	if ((scheme !== 'http' && scheme !== 'https') || !rest.startsWith('//')) return '';
	const slash = rest.indexOf('/', 2);
	const authority = slash < 0 ? rest.slice(2) : rest.slice(2, slash);
	if (slash >= 0 && BAD_ESCAPE.test(rest.slice(slash))) return '';
	// Credentials in a link would be published with the event (core #132).
	if (authority.includes('@')) return '';
	return authority !== '' && validHost(authority) ? s : '';
}

/* mapping.resolveCoords: a decimal pair within range and not 0,0, or
   null. Hex floats, which Go would also read, are not coordinates. */
function resolveCoords(latS, lngS) {
	const latT = trimSpace(latS);
	const lngT = trimSpace(lngS);
	if (/[xX]/.test(latT + lngT)) return null;
	const lat = goParseFloat(latT);
	const lng = goParseFloat(lngT);
	if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
	if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
	if (lat === 0 && lng === 0) return null;
	return [lat, lng];
}

function newEvent() {
	return {
		title: '',
		description: '',
		category: '',
		categories: [],
		date: '',
		startTime: '',
		endTime: '',
		location: { name: '', address: '' },
		price: { free: false, amount: null },
		organizer: '',
		url: '',
		image: '',
		ticketRequired: false,
		registrationRequired: false,
		familyFriendly: false,
		cancelled: false,
		postponed: false,
		soldOut: false,
		place: '',
		sourceId: '',
	};
}

/* ---------- mapping/daterange.go ---------- */

const ISO_DATE = '(\\d{4})-(\\d{2})-(\\d{2})';
const NUMERIC_DATE = '(\\d{1,2})\\.\\s?(\\d{1,2})\\.((?:\\s?\\d{4}|\\d{2})\\b)?';
const NAMED_DATE =
	'(\\d{1,2})\\.?\\s?(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\\b\\.?(?:\\s?(\\d{4})\\b)?';
const BARE_DAY = '(\\d{1,2})\\.';
const RANGE_SEP =
	'(?:,?\\s*(?:um\\s+)?\\d{1,2}[:.]\\d{2}(?:\\s*Uhr)?)?\\s*(?:–|—|-|/|\\bbis(?:\\s+zum)?\\b|\\bto\\b)\\s*(?:(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|mo|di|mi|do|fr|sa|so)\\b\\.?,?\\s*)?';
const FULL_DATE = `(?:${ISO_DATE}|${NUMERIC_DATE}|${NAMED_DATE})`;
// groups: start 1-9 (ISO, numeric, named), 10 bare day, end 11-19
const RANGE_PATTERN = `(?i)\\b(?:${ISO_DATE}|${NUMERIC_DATE}|${NAMED_DATE}|${BARE_DAY})${RANGE_SEP}${FULL_DATE}`;
const SINGLE_PATTERN = `(?i)\\b${FULL_DATE}`;

/* a date as written from the nine groups of FULL_DATE: month and year are
   0 when missing */
function readDate(g) {
	const n = (s) => Number(trimSpace(s || '')) || 0;
	if (g[0]) return { day: n(g[2]), month: n(g[1]), year: n(g[0]) };
	if (g[3]) {
		const year = n(g[5]);
		return { day: n(g[3]), month: n(g[4]), year: trimSpace(g[5] || '').length === 2 ? year + 2000 : year };
	}
	const name = GERMAN_MONTHS[String(g[7] || '').toLowerCase()];
	return { day: n(g[6]), month: SHORT_MONTHS.indexOf(name) + 1, year: n(g[8]) };
}

const validDate = (d, year) => d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysIn(d.month, year);
const before = (a, b) => a.month * 100 + a.day < b.month * 100 + b.day;
const isoDay = (d, year) => `${pad(year, 4)}-${pad(d.month, 2)}-${pad(d.day, 2)}`;

/* mapping.ParseDateRange: the first date range in s, else the first single
   date, as { first, last }, or null */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function parseDateRange(s, ctx) {
	const text = cleanText(s);
	let start;
	let end;
	let g = mustRegexp(RANGE_PATTERN).re.exec(text);
	if (g) {
		start = g[10] ? { day: Number(g[10]), month: 0, year: 0 } : readDate(g.slice(1, 10));
		end = readDate(g.slice(11, 20));
	} else {
		g = mustRegexp(SINGLE_PATTERN).re.exec(text);
		if (!g) return null;
		start = readDate(g.slice(1, 10));
		end = Object.assign({}, start);
	}
	if (!start.month) start.month = end.month;
	if (!end.year) {
		end.year = start.year;
		if (!end.year) {
			if (!validDate(end, 2000)) return null; // a leap year, so 29 February counts
			const wall = { month: end.month, day: end.day, hour: 0, min: 0, sec: 0 };
			end.year = wallAt(inferYear({ wall: wall }, ctx.tz, ctx.now), ctx.tz).year;
		} else if (before(end, start)) {
			end.year++;
		}
	}
	if (!start.year) start.year = before(end, start) ? end.year - 1 : end.year;
	if (!validDate(start, start.year)) return null;
	const first = isoDay(start, start.year);
	// A reversed or impossible end leaves the start alone.
	let last = validDate(end, end.year) ? isoDay(end, end.year) : first;
	if (last < first) last = first;
	return { first: first, last: last };
}

/* mapping.Rules.LastDay: the last day of an event over several days, or ''.
   Notes on values that don't parse are left to buildEvent. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function lastDay(item, m, ev, ctx) {
	const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ev.date);
	if (!date || !validDate({ month: Number(date[2]), day: Number(date[3]) }, Number(date[1]))) return '';
	const later = (last) => (last > ev.date ? last : '');
	const read = (field) => resolveString(item, m[field] || {}, field, []);
	const range = read('dateRange');
	if (range) {
		const r = parseDateRange(range, ctx);
		if (r && r.last > ev.date) return r.last;
	}
	const time = (field) => (m[field] ? resolveTime(item, m[field], field, ctx, []) : null);
	if (m.endDate?.format) {
		const end = time('endDate');
		if (end) return later(localParts(end.ms, ctx.tz)[0]);
	} else {
		const s = read('endDate');
		const r = s ? parseDateRange(s, ctx) : null;
		if (r) return later(r.first);
	}
	const start = time('start');
	const end = start && time('end');
	if (!end || end.ms <= start.ms) return '';
	let ms = end.ms;
	if (start.clock && end.clock) {
		if (ms - start.ms < 86400000) return '';
		ms -= 1; // an end at midnight belongs to the day before
	}
	return later(localParts(ms, ctx.tz)[0]);
}

/* mapping.BuildEvent */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function buildEvent(item, m, ctx) {
	m = m || {};
	const notes = [];
	const str = (field) => resolveString(item, m[field] || {}, field, notes);
	const ev = newEvent();
	ev.title = cleanText(str('title'));
	ev.description = cleanMultiline(str('description'));
	ev.category = cleanText(str('category'));
	ev.organizer = cleanText(str('organizer'));
	ev.url = safeURL(str('url'), true);
	ev.image = safeURL(str('image'), false);
	ev.location = { name: cleanText(str('locationName')), address: cleanText(str('locationAddress')) };
	const coords = resolveCoords(str('locationLat'), str('locationLng'));
	if (coords) [ev.location.lat, ev.location.lng] = coords;
	else if (m.locationLat || m.locationLng)
		notes.push('No valid coordinates (locationLat, locationLng): the area filter needs the place’s coordinates.');
	ev.place = trimSpace(str('placeRef'));
	ev.price = resolvePrice(item, m.price, notes);
	ev.ticketRequired = resolveBool(item, m.ticketRequired);
	ev.registrationRequired = resolveBool(item, m.registrationRequired);
	ev.familyFriendly = resolveBool(item, m.familyFriendly);
	ev.postponed = resolveBool(item, m.postponed);
	ev.soldOut = resolveBool(item, m.soldOut);
	ev.cancelled = resolveBool(item, m.cancelled) || ev.postponed;
	ev.sourceId = str('sourceId');
	const start = m.start ? resolveTime(item, m.start, 'start', ctx, notes) : null;
	if (start) {
		[ev.date, ev.startTime] = localParts(start.ms, ctx.tz);
		if (!start.clock) ev.startTime = '';
		if (start.clock && m.end) {
			const end = resolveTime(item, m.end, 'end', ctx, notes);
			if (end?.clock && end.ms > start.ms) ev.endTime = localParts(end.ms, ctx.tz)[1];
		}
	} else {
		ev.date = str('date');
		ev.startTime = str('startTime');
		ev.endTime = str('endTime');
	}
	const range = str('dateRange');
	if (range) {
		const r = parseDateRange(range, ctx);
		if (r) ev.date = r.first;
		else notes.push(`dateRange: “${range}” holds no date the core can read.`);
	}
	const last = lastDay(item, m, ev, ctx);
	if (last)
		notes.push(
			'Runs over several days, to ' +
				last +
				': the core makes one event per opening day from today on (hours of the event, its place or the source); the test mode shows only the first day.',
		);
	if (!ev.title) notes.push('No title.');
	if (!ev.date) notes.push('No date: the event can’t be shown.');
	return { event: ev, notes: notes, lastDay: last };
}

/* ---------- htmlsel ---------- */

function isIdentChar(c) {
	return c === '-' || c === '_' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
}

function readIdent(s) {
	let k = 0;
	while (k < s.length && isIdentChar(s[k])) k++;
	return [s.slice(0, k), s.slice(k)];
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function parseCompound(s) {
	const c = { tag: '', id: '', classes: [], attrs: [], nthOfType: 0 };
	if (s[0] === '*') {
		c.tag = '*';
		s = s.slice(1);
	} else if (s.length > 0 && isIdentChar(s[0])) {
		[c.tag, s] = readIdent(s);
		c.tag = c.tag.toLowerCase();
	}
	while (s.length > 0) {
		let name;
		switch (s[0]) {
			case '.':
				[name, s] = readIdent(s.slice(1));
				if (!name) throw new Error('empty class name');
				c.classes.push(name);
				break;
			case '#':
				[name, s] = readIdent(s.slice(1));
				if (!name) throw new Error('empty id');
				c.id = name;
				break;
			case '[': {
				const end = s.indexOf(']');
				if (end < 0) throw new Error("unclosed '['");
				const body = s.slice(1, end);
				s = s.slice(end + 1);
				const cond = { name: '', op: '', value: '' };
				for (const op of ['~=', '*=', '=']) {
					const at = body.indexOf(op);
					if (at >= 0) {
						cond.name = body.slice(0, at);
						cond.op = op;
						cond.value = body.slice(at + op.length);
						break;
					}
				}
				if (!cond.op) cond.name = body;
				cond.name = trimSpace(cond.name).toLowerCase();
				cond.value = trimSet(trimSpace(cond.value), '"\'');
				if (!cond.name) throw new Error('empty attribute name');
				c.attrs.push(cond);
				break;
			}
			case ':':
				[name, s] = readIdent(s.slice(1));
				if (name === 'first-of-type') {
					c.nthOfType = 1;
				} else if (name === 'nth-of-type') {
					if (s[0] !== '(') throw new Error(':nth-of-type needs (n)');
					const end = s.indexOf(')');
					if (end < 0) throw new Error('unclosed :nth-of-type(');
					const v = trimSpace(s.slice(1, end));
					if (!/^[+-]?\d+$/.test(v) || Number(v) < 1) throw new Error(':nth-of-type only supports a plain number');
					c.nthOfType = Number(v);
					s = s.slice(end + 1);
				} else {
					throw new Error(`pseudo-class :${name} not supported`);
				}
				break;
			case ' ':
			case '\t':
			case '\n':
			case '>':
				return [c, s];
			default:
				throw new Error(`unexpected ${JSON.stringify(s[0])}`);
		}
	}
	return [c, s];
}

/* htmlsel.Parse; throws Error with the core's message */
function parseSelector(src) {
	const steps = [];
	let s = trimSpace(src);
	if (s === '') throw new Error('empty selector');
	let child = false;
	while (s.length > 0) {
		s = trimSet(s, ' \t\n', true, false);
		if (s[0] === '>') {
			if (steps.length === 0 || child) throw new Error(`selector ${JSON.stringify(src)}: misplaced '>'`);
			child = true;
			s = s.slice(1);
			continue;
		}
		if (s === '') break;
		let c;
		try {
			[c, s] = parseCompound(s);
		} catch (e) {
			throw new Error(`selector ${JSON.stringify(src)}: ${e.message}`);
		}
		steps.push({ c: c, child: child });
		child = false;
	}
	if (child) throw new Error(`selector ${JSON.stringify(src)}: dangling '>'`);
	return { steps: steps, src: src };
}

function attrOf(n, name) {
	const list = n.attributes;
	for (let k = 0; k < list.length; k++) {
		if (equalFold(list[k].name, name)) return list[k].value;
	}
	return null;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function compoundMatch(c, n) {
	if (n.nodeType !== 1) return false;
	const tag = n.localName;
	if (c.tag && c.tag !== '*' && tag !== c.tag) return false;
	if (c.id && (attrOf(n, 'id') || '') !== c.id) return false;
	if (c.classes.length) {
		const have = fields(attrOf(n, 'class') || '');
		if (!c.classes.every((want) => have.indexOf(want) >= 0)) return false;
	}
	for (const a of c.attrs) {
		const v = attrOf(n, a.name);
		if (v === null) return false;
		if (a.op === '=' && v !== a.value) return false;
		if (a.op === '~=' && fields(v).indexOf(a.value) < 0) return false;
		if (a.op === '*=' && v.indexOf(a.value) < 0) return false;
	}
	if (c.nthOfType > 0) {
		let idx = 0;
		for (let s = n.parentNode.firstChild; s; s = s.nextSibling) {
			if (s.nodeType === 1 && s.localName === tag) idx++;
			if (s === n) break;
		}
		if (idx !== c.nthOfType) return false;
	}
	return true;
}

function matchAt(sel, i, n, scope) {
	if (!compoundMatch(sel.steps[i].c, n)) return false;
	if (i === 0) return true;
	const limit = scope ? scope.parentNode : null;
	if (sel.steps[i].child) {
		const p = n.parentNode;
		return !!p && p !== limit && matchAt(sel, i - 1, p, scope);
	}
	for (let p = n.parentNode; p && p !== limit; p = p.parentNode) {
		if (matchAt(sel, i - 1, p, scope)) return true;
	}
	return false;
}

function selMatch(sel, n, scope) {
	return matchAt(sel, sel.steps.length - 1, n, scope);
}

function queryAll(sel, root) {
	const out = [];
	(function walk(n) {
		for (let c = n.firstChild; c; c = c.nextSibling) {
			if (selMatch(sel, c, root)) out.push(c);
			walk(c);
		}
	})(root);
	return out;
}

function nodeText(n) {
	let b = '';
	(function walk(x) {
		if (x.nodeType === 3) b += x.data;
		else if (x.nodeType === 1) {
			if (x.localName === 'script' || x.localName === 'style') return;
			if (x.localName === 'br') b += ' ';
		}
		for (let c = x.firstChild; c; c = c.nextSibling) walk(c);
		if (x.nodeType === 1 && (x.localName === 'p' || x.localName === 'div' || x.localName === 'li')) b += ' ';
	})(n);
	return fields(b).join(' ');
}

function parseHTML(body) {
	const doc = new DOMParser().parseFromString(body, 'text/html');
	// The core parses with scripting enabled: <noscript> holds raw text.
	Array.prototype.forEach.call(doc.querySelectorAll('noscript'), (el) => {
		el.textContent = el.innerHTML;
	});
	return doc;
}

/* ---------- the sources ---------- */

class SourceError extends Error {}

function resolveURL(v, base) {
	if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v) || !base) return v;
	try {
		return new URL(v, base).href;
	} catch {
		return v;
	}
}

function extractValue(item, r, base) {
	let nodes;
	if (!r.sel) nodes = [item];
	else if (r.rule.all) {
		nodes = queryAll(r.sel, item);
		const skipN = Number(r.rule.skip) || 0;
		if (skipN > 0) nodes = skipN >= nodes.length ? [] : nodes.slice(skipN);
	} else {
		const all = queryAll(r.sel, item);
		nodes = all.length ? [all[0]] : [];
	}
	const parts = [];
	nodes.forEach((n) => {
		let v;
		if (r.rule.attr) {
			v = trimSpace(attrOf(n, r.rule.attr) || '');
			if (v !== '' && base && (r.rule.attr === 'href' || r.rule.attr === 'src')) v = resolveURL(v, base);
		} else if (r.rule.html) {
			v = n.innerHTML;
		} else {
			v = nodeText(n);
		}
		if (trimSpace(v) !== '') parts.push(v);
	});
	let v = parts.join(r.rule.html ? '</p>' : '\n');
	if (r.re && v !== '') v = regexValue(r.re, v);
	return trimSpace(v);
}

function htmlItems(body, cfg, result) {
	if (!cfg.itemSelector) throw new SourceError('html source: “itemSelector” is required.');
	let itemSel;
	try {
		itemSel = parseSelector(cfg.itemSelector);
	} catch (e) {
		throw new SourceError(`itemSelector: ${e.message}`);
	}
	const extract = cfg.extract || {};
	const rules = Object.keys(extract)
		.sort()
		.map((name) => {
			const raw = extract[name];
			const rule = typeof raw === 'string' ? { selector: raw } : raw || {};
			const r = { name: name, rule: rule, sel: null, re: null };
			if (rule.selector) {
				try {
					r.sel = parseSelector(rule.selector);
				} catch (e) {
					throw new SourceError(`extract “${name}”: ${e.message}`);
				}
			}
			if (rule.regex) {
				const rx = goRegexp(rule.regex);
				if (rx.error && rx.error.kind === 'go') throw new SourceError(`extract “${name}”: regex: ${rx.error.message}`);
				if (rx.error)
					result.warnings.push(`extract “${name}”: ${rx.error.message}; the value is shown without the regex.`);
				else r.re = rx;
			}
			return r;
		});
	const doc = parseHTML(body);
	const items = queryAll(itemSel, doc);
	if (!items.length) throw new SourceError(`itemSelector “${cfg.itemSelector}” matched nothing in the sample.`);
	let sections = null;
	if (cfg.sectionSelector) {
		let secSel;
		try {
			secSel = parseSelector(cfg.sectionSelector);
		} catch (e) {
			throw new SourceError(`sectionSelector: ${e.message}`);
		}
		sections = new Array(items.length).fill('');
		const index = new Map(items.map((it, k) => [it, k]));
		let current = '';
		(function walk(/** @type {Node} */ n) {
			for (let c = n.firstChild; c; c = c.nextSibling) {
				if (selMatch(secSel, c, doc)) current = nodeText(c);
				if (index.has(c)) sections[index.get(c)] = current;
				walk(c);
			}
		})(doc);
	}
	const base = cfg.url || '';
	result.columns = (sections ? ['section'] : []).concat(rules.map((r) => r.name));
	const meta = doc.querySelector('meta[name="robots" i]');
	if (meta && /noindex|none|noarchive/i.test(meta.getAttribute('content') || '') && !cfg.ignoreNoindex) {
		result.warnings.push(
			'The sample has <meta name="robots" content="' +
				meta.getAttribute('content') +
				'">: the core drops the events of this page unless “Ignore noindex” is set.',
		);
	}
	return items.map((it, k) => {
		const values = {};
		if (sections) values.section = sections[k];
		rules.forEach((r) => {
			values[r.name] = extractValue(it, r, base);
		});
		return values;
	});
}

function jsonItems(body, cfg) {
	let root;
	try {
		root = parseJSONKeepNumbers(body);
	} catch (e) {
		throw new SourceError(`parse json: ${e.message}`);
	}
	let items = root;
	if (cfg.itemsPath) {
		items = getPath(root, cfg.itemsPath);
		if (items === undefined) throw new SourceError(`itemsPath “${cfg.itemsPath}” not found in the sample.`);
	}
	if (!Array.isArray(items)) throw new SourceError(`itemsPath “${cfg.itemsPath || ''}” does not point to an array.`);
	return items;
}

function rssItems(body) {
	const decl = /^\s*<\?xml[^>]*\bencoding\s*=\s*["']([^"']+)["']/.exec(body);
	if (decl && !equalFold(decl[1], 'utf-8'))
		throw new SourceError(
			'parse rss: xml: encoding “' +
				decl[1] +
				'” declared but Decoder.CharsetReader is nil (the core reads only UTF-8 feeds).',
		);
	const doc = new DOMParser().parseFromString(body, 'application/xml');
	const error = doc.getElementsByTagName('parsererror')[0];
	if (error) throw new SourceError(`parse rss: ${trimSpace(error.textContent).split('\n')[0]}`);
	const items = [];
	const children = (n, name) =>
		Array.prototype.filter.call(n.childNodes, (c) => c.nodeType === 1 && (!name || c.localName === name));
	children(doc.documentElement, 'channel').forEach((channel) => {
		children(channel, 'item').forEach((raw) => {
			const item = {};
			const put = (key, v) => {
				if (!(key in item)) item[key] = v;
				else if (Array.isArray(item[key])) item[key].push(v);
				else item[key] = [item[key], v];
			};
			children(raw).forEach((f) => {
				const key = f.localName.toLowerCase();
				let text = '';
				f.childNodes.forEach((c) => {
					if (c.nodeType === 3 || c.nodeType === 4) text += c.data;
				});
				put(key, text);
				Array.prototype.forEach.call(f.attributes, (a) => put(`${key}@${a.localName.toLowerCase()}`, a.value));
			});
			items.push(item);
		});
	});
	return items;
}

/* ---------- iCalendar (sources/ical.go, without RRULE expansion) ---------- */

const ICAL_PROPERTIES = [
	'BEGIN',
	'END',
	'VERSION',
	'PRODID',
	'CALSCALE',
	'METHOD',
	'UID',
	'DTSTAMP',
	'DTSTART',
	'DTEND',
	'DURATION',
	'SUMMARY',
	'DESCRIPTION',
	'LOCATION',
	'URL',
	'ORGANIZER',
	'ATTENDEE',
	'CATEGORIES',
	'CLASS',
	'STATUS',
	'TRANSP',
	'SEQUENCE',
	'CREATED',
	'LAST-MODIFIED',
	'RRULE',
	'RDATE',
	'EXDATE',
	'RECURRENCE-ID',
	'GEO',
	'PRIORITY',
	'RESOURCES',
	'CONTACT',
	'COMMENT',
	'ATTACH',
	'RELATED-TO',
	'REQUEST-STATUS',
	'TZID',
	'TZNAME',
	'TZOFFSETFROM',
	'TZOFFSETTO',
	'TZURL',
	'TRIGGER',
	'ACTION',
	'REPEAT',
	'IMAGE',
	'COLOR',
	'CONFERENCE',
	'REFRESH-INTERVAL',
];

function startsICalProperty(l) {
	const m = /[;:]/.exec(l);
	if (!m || m.index <= 0) return false;
	const name = l.slice(0, m.index);
	if (name.startsWith('X-')) return /^[A-Z0-9-]*$/.test(name);
	return ICAL_PROPERTIES.indexOf(name) >= 0;
}

function unfoldStrict(s) {
	s = s.split('\r\n').join('\n').split('\r').join('\n');
	const lines = [];
	s.split('\n').forEach((l) => {
		if ((l[0] === ' ' || l[0] === '\t') && lines.length) lines[lines.length - 1] += l.slice(1);
		else lines.push(l);
	});
	return lines;
}

function unfold(s) {
	const crlf = s.split('\r\n').length - 1;
	if (crlf === 0 || crlf * 2 <= s.split('\n').length - 1) return unfoldStrict(s);
	const lines = [];
	let prevBare = false;
	s.split('\n').forEach((raw) => {
		const isCRLF = raw.endsWith('\r');
		const l = isCRLF ? raw.slice(0, -1) : raw;
		if (l === '') {
			// skipped
		} else if (!lines.length) {
			lines.push(l);
		} else if (prevBare && !startsICalProperty(l)) {
			if (l[0] === '\t') lines[lines.length - 1] += `\n${l.slice(1)}`;
			else lines[lines.length - 1] += ` ${l[0] === ' ' ? l.slice(1) : l}`;
		} else if (l[0] === ' ' || l[0] === '\t') {
			lines[lines.length - 1] += l.slice(1);
		} else {
			lines.push(l);
		}
		prevBare = !isCRLF;
	});
	return lines;
}

function parseICalLine(line) {
	let inQuote = false;
	let colon = -1;
	for (let k = 0; k < line.length; k++) {
		if (line[k] === '"') inQuote = !inQuote;
		else if (line[k] === ':' && !inQuote) {
			colon = k;
			break;
		}
	}
	if (colon < 0) return null;
	const parts = line.slice(0, colon).split(';');
	const p = { name: parts[0].toUpperCase(), params: {}, value: line.slice(colon + 1) };
	parts.slice(1).forEach((kv) => {
		const eq = kv.indexOf('=');
		if (eq >= 0) p.params[kv.slice(0, eq).toUpperCase()] = trimSet(kv.slice(eq + 1), '"');
	});
	return p;
}

function unescapeICal(s) {
	return s.replace(
		/\\[nN,;"\\]/g,
		(m) => ({ '\\n': '\n', '\\N': '\n', '\\,': ',', '\\;': ';', '\\"': '"', '\\\\': '\\' })[m],
	);
}

function parseCalendar(s) {
	const events = [];
	let calTZ = '';
	let cur = null;
	let depth = 0;
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	unfold(s).forEach((line) => {
		if (line === '') return;
		const p = parseICalLine(line);
		if (!p) return;
		if (p.name === 'BEGIN' && equalFold(p.value, 'VEVENT')) {
			cur = {};
			depth = 0;
		} else if (p.name === 'END' && equalFold(p.value, 'VEVENT')) {
			if (cur) events.push(cur);
			cur = null;
		} else if (cur && p.name === 'BEGIN') {
			depth++;
		} else if (cur && p.name === 'END') {
			depth--;
		} else if (cur && depth === 0) {
			cur[p.name] ||= [];
			cur[p.name].push(p);
		} else if (!cur && p.name === 'X-WR-TIMEZONE') {
			calTZ = trimSpace(p.value);
		}
	});
	return { events: events, calTZ: calTZ };
}

/* strconv.ParseFloat for decimal and hex floats, with Go's digit
   separators; NaN for what Go rejects. Inf and NaN, which Go reads,
   are also NaN here: no caller accepts them. */
const GO_DEC_FLOAT = /^[+-]?(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/;
const GO_HEX_FLOAT =
	/^([+-]?)0[xX](?:_?([0-9a-fA-F](?:_?[0-9a-fA-F])*)(?:\.((?:[0-9a-fA-F](?:_?[0-9a-fA-F])*)?))?|\.([0-9a-fA-F](?:_?[0-9a-fA-F])*))[pP]([+-]?\d(?:_?\d)*)$/;
function goParseFloat(s) {
	if (GO_DEC_FLOAT.test(s)) return Number(s.replace(/_/g, ''));
	const m = GO_HEX_FLOAT.exec(s);
	if (!m) return NaN;
	const intPart = (m[2] || '').replace(/_/g, '');
	const frac = (m[2] !== undefined ? m[3] || '' : m[4]).replace(/_/g, '');
	let mant = BigInt(`0x0${intPart}${frac}`);
	if (mant === 0n) return m[1] === '-' ? -0 : 0;
	let exp = Number(m[5].replace(/_/g, '')) - 4 * frac.length;
	// Keep 60 bits and a sticky bit, so Number() rounds as Go does.
	const extra = mant.toString(2).length - 60;
	if (extra > 0) {
		const sticky = (mant & ((1n << BigInt(extra)) - 1n)) !== 0n ? 1n : 0n;
		mant = (mant >> BigInt(extra)) | sticky;
		exp += extra;
	}
	const half = Math.trunc(exp / 2);
	const v = Number(mant) * 2 ** half * 2 ** (exp - half);
	return m[1] === '-' ? -v : v;
}

/* sources.parseGeo: GEO "lat;lng" in degrees, or null when out of
   range, not numeric or 0;0. Unlike mapping.resolveCoords, the core
   reads hex floats here. */
function parseGeo(s) {
	const t = trimSpace(s);
	const semi = t.indexOf(';');
	if (semi < 0) return null;
	const lat = goParseFloat(trimSpace(t.slice(0, semi)));
	const lng = goParseFloat(trimSpace(t.slice(semi + 1)));
	if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
	if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
	if (lat === 0 && lng === 0) return null;
	return [lat, lng];
}

const first = (v, name) => v[name]?.[0] || null;
const vtext = (v, name) => {
	const p = first(v, name);
	return p ? unescapeICal(p.value) : '';
};

function parseICalTime(p, calTZ, ctx) {
	const v = trimSpace(p.value);
	if (equalFold(p.params.VALUE || '', 'DATE') || v.length === 8) {
		const parsed = parseLayout('20060102', v);
		if (parsed.error) return { error: parsed.error };
		return { ms: wallToInstant(parsed.wall, ctx.tz), allDay: true, wall: parsed.wall };
	}
	if (v.endsWith('Z')) {
		const parsed = parseLayout('20060102T150405Z', v);
		if (parsed.error) return { error: parsed.error };
		return { ms: utcMs(parsed.wall), allDay: false };
	}
	let tz = ctx.tz;
	const name = p.params.TZID || calTZ;
	if (name && validTimeZone(name.replace(/^\//, ''))) tz = name.replace(/^\//, '');
	const parsed = parseLayout('20060102T150405', v);
	if (parsed.error) return { error: parsed.error };
	return { ms: wallToInstant(parsed.wall, tz), allDay: false };
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function parseICalDuration(s) {
	s = trimSpace(s).toUpperCase();
	const neg = s.startsWith('-');
	s = s.replace(/^[+-]+/, '');
	if (!s.startsWith('P')) return null;
	let d = 0;
	let inTime = false;
	let num = '';
	for (const r of s.slice(1)) {
		if (r >= '0' && r <= '9') num += r;
		else if (r === 'T') inTime = true;
		else {
			if (!/^\d+$/.test(num)) return null;
			const v = Number(num);
			num = '';
			if (r === 'W') d += v * 7 * 86400000;
			else if (r === 'D') d += v * 86400000;
			else if (r === 'H' && inTime) d += v * 3600000;
			else if (r === 'M' && inTime) d += v * 60000;
			else if (r === 'S' && inTime) d += v * 1000;
			else return null;
		}
	}
	return neg ? -d : d;
}

function icalLocation(v) {
	const p = first(v, 'LOCATION');
	if (!p) return null;
	const raws = p.value.split('\n');
	if (raws.length === 1) {
		const name = cleanText(unescapeICal(p.value));
		return name ? { name: name, address: '' } : null;
	}
	const parts = raws.map((raw) => trimSpace(trimSet(cleanText(unescapeICal(raw)), '*•', true, false))).filter(Boolean);
	if (!parts.length) return null;
	return { name: parts[0], address: parts.slice(1).join(', ') };
}

function icalImage(v) {
	for (const p of v.IMAGE || []) {
		if (!equalFold(p.params.ENCODING || '', 'BASE64') && !equalFold(p.params.VALUE || '', 'BINARY'))
			return trimSpace(p.value);
	}
	for (const p of v.ATTACH || []) {
		if ((p.params.FMTTYPE || '').toLowerCase().startsWith('image/') && !equalFold(p.params.ENCODING || '', 'BASE64'))
			return trimSpace(p.value);
	}
	return '';
}

function utcStamp(ms) {
	const d = new Date(ms);
	return (
		pad(d.getUTCFullYear(), 4) +
		pad(d.getUTCMonth() + 1, 2) +
		pad(d.getUTCDate(), 2) +
		'T' +
		pad(d.getUTCHours(), 2) +
		pad(d.getUTCMinutes(), 2) +
		pad(d.getUTCSeconds(), 2)
	);
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
function icalEvents(body, cfg, ctx, result) {
	if (body.indexOf('BEGIN:VCALENDAR') < 0)
		throw new SourceError('The sample is not an iCalendar file (no BEGIN:VCALENDAR).');
	const cal = parseCalendar(body);
	const vevents = cal.events;
	if (cfg.icalUTCAs) {
		const s = trimSpace(cfg.icalUTCAs);
		let shift = 0;
		if (!equalFold(s, 'local')) {
			const m = /^([+-])(\d{2}):?(\d{2})$/.exec(s);
			if (!m) throw new SourceError(`icalUTCAs “${cfg.icalUTCAs}”: want “local” or an offset like “+01:00”.`);
			shift = (Number(m[2]) * 60 + Number(m[3])) * 60000 * (m[1] === '-' ? -1 : 1);
		}
		vevents.forEach((v) => {
			['DTSTART', 'DTEND', 'RECURRENCE-ID', 'EXDATE'].forEach((name) => {
				(v[name] || []).forEach((p) => {
					p.value = p.value
						.split(',')
						.map((val) => {
							const parsed = parseLayout('20060102T150405Z', trimSpace(val));
							return parsed.error ? val : utcStamp(utcMs(parsed.wall) + shift);
						})
						.join(',');
				});
			});
		});
	}
	const overridden = {};
	vevents.forEach((v) => {
		const rid = first(v, 'RECURRENCE-ID');
		if (!rid) return;
		const t = parseICalTime(rid, cal.calTZ, ctx);
		if (t.error) return;
		const uid = vtext(v, 'UID');
		overridden[uid] ||= {};
		overridden[uid][Math.floor(t.ms / 1000)] = true;
	});
	const plainUIDs = {};
	vevents.forEach((v) => {
		if (!first(v, 'RECURRENCE-ID') && !first(v, 'RRULE'))
			plainUIDs[vtext(v, 'UID')] = (plainUIDs[vtext(v, 'UID')] || 0) + 1;
	});
	const rows = [];
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	vevents.forEach((v) => {
		const dtstart = first(v, 'DTSTART');
		if (!dtstart) return;
		const start = parseICalTime(dtstart, cal.calTZ, ctx);
		if (start.error) {
			result.warnings.push(`Skipped “${vtext(v, 'SUMMARY')}”: DTSTART: ${start.error}.`);
			return;
		}
		let length = 0;
		const dtend = first(v, 'DTEND');
		const dur = first(v, 'DURATION');
		if (dtend) {
			const end = parseICalTime(dtend, cal.calTZ, ctx);
			if (!end.error) length = end.ms - start.ms;
		} else if (dur) {
			const d = parseICalDuration(dur.value);
			if (d !== null) length = d;
		}
		const uid = vtext(v, 'UID');
		const rid = first(v, 'RECURRENCE-ID');
		const rule = first(v, 'RRULE');
		const recurring = !!rule && !rid;
		const notes = [];
		if (recurring)
			notes.push(
				'Repeats (RRULE:' +
					rule.value +
					'). The test mode shows only the first date; the core adds the others within the fetch window.',
			);
		const occ = start.ms;
		const outside = occ + length < ctx.from || occ >= ctx.to;
		if (outside && ctx.window) return;
		const ev = icalEvent(v, cfg, occ, length, start.allDay, ctx, start.wall);
		ev.cancelled = equalFold(trimSpace(vtext(v, 'STATUS')), 'CANCELLED');
		const geo = first(v, 'GEO');
		if (geo && ev.location.lat === undefined)
			notes.push(
				`GEO:${geo.value} is not a valid coordinate pair (“lat;lng” in degrees, not 0;0): the core ignores it.`,
			);
		if (recurring || (!rid && plainUIDs[uid] > 1)) ev.sourceId = `${uid}|${utcStamp(occ)}`;
		else if (rid) {
			const t = parseICalTime(rid, cal.calTZ, ctx);
			if (!t.error) ev.sourceId = `${uid}|${utcStamp(t.ms)}`;
		}
		const values = {};
		Object.keys(v).forEach((name) => {
			values[name] = v[name].map((p) => p.value).join(' | ');
		});
		const days = outside ? [ev] : splitDays(ev, occ, length, start.allDay, ctx);
		if (days[0] && days[0] !== ev)
			notes.push(
				'Runs over several days: the core shows only the opening days, with their hours (place or source); the test mode applies no opening hours.',
			);
		days.forEach((e) => rows.push({ item: values, event: e, notes: notes.slice(), outside: outside }));
	});
	return rows;
}

// biome-ignore lint/complexity/useMaxParams: split in #114
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function icalEvent(v, cfg, start, length, allDay, ctx, wall) {
	const ev = newEvent();
	ev.title = cleanText(vtext(v, 'SUMMARY'));
	ev.description = cleanMultiline(vtext(v, 'DESCRIPTION'));
	ev.url = trimSpace(vtext(v, 'URL'));
	ev.image = icalImage(v);
	ev.organizer = cfg.organizer || '';
	ev.familyFriendly = !!cfg.familyFriendly;
	ev.sourceId = vtext(v, 'UID');
	const cats = vtext(v, 'CATEGORIES');
	if (cats) ev.category = cleanText(cats.split(',')[0]);
	const org = first(v, 'ORGANIZER');
	if (org) {
		if (org.params.CN) ev.organizer = cleanText(org.params.CN);
		else {
			const name = cleanText(unescapeICal(org.value));
			if (name && !/^(mailto|https?|urn|tel|sip):/i.test(name)) ev.organizer = name;
		}
	}
	const apple = first(v, 'X-APPLE-STRUCTURED-LOCATION');
	if (apple?.params['X-TITLE']) {
		ev.location = {
			name: cleanText(unescapeICal(apple.params['X-TITLE'])),
			address: cleanText(unescapeICal(apple.params['X-ADDRESS'] || '')),
		};
	} else {
		ev.location = icalLocation(v) || { name: cfg.locationDefault || '', address: '' };
	}
	const geo = first(v, 'GEO');
	const coords = geo ? parseGeo(geo.value) : null;
	if (coords) [ev.location.lat, ev.location.lng] = coords;
	if (allDay) {
		ev.date = `${pad(wall.year, 4)}-${pad(wall.month, 2)}-${pad(wall.day, 2)}`;
		return ev;
	}
	[ev.date, ev.startTime] = localParts(start, ctx.tz);
	if (length > 0) {
		const [endDate, endTime] = localParts(start + length, ctx.tz);
		if (endDate === ev.date) ev.endTime = endTime;
	}
	return ev;
}

function splitDays(ev, start, length, allDay, ctx) {
	let firstDay;
	let lastDay;
	if (allDay) {
		const n = Math.round(length / 86400000);
		if (n <= 1) return [ev];
		const w = wallAt(start, ctx.tz);
		firstDay = { year: w.year, month: w.month, day: w.day };
		lastDay = normalizedWall({ year: w.year, month: w.month, day: w.day + n - 1 });
	} else {
		if (length < 86400000) return [ev];
		firstDay = wallAt(start, ctx.tz);
		lastDay = wallAt(start + length - 1, ctx.tz);
	}
	const day = (w) => `${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`;
	const fromDay = localParts(ctx.from, ctx.tz)[0];
	const toDay = localParts(ctx.to, ctx.tz)[0];
	const last = day(lastDay);
	const out = [];
	for (let k = 0; ; k++) {
		const d = day(normalizedWall({ year: firstDay.year, month: firstDay.month, day: firstDay.day + k }));
		if (d > last || d >= toDay) break;
		if (d < fromDay) continue;
		const e = Object.assign({}, ev);
		if (d !== ev.date) {
			e.date = d;
			e.startTime = '';
			e.endTime = '';
		}
		e.sourceId = `${ev.sourceId}|${d}`;
		out.push(e);
		if (k > 400) break;
	}
	return out;
}

/* ---------- filter.go ---------- */

const CANCEL_WORDS =
	'(?:abgesagt|entfällt|entfaellt|fällt aus|faellt aus|ausgefallen|verschoben|cancelled|canceled|postponed)';
let CANCEL_RE = null;

/* sources.markCancelledByTitle: the first marker that matches decides;
   "verschoben"/"postponed" also marks the event as postponed */
function markCancelledByTitle(e) {
	for (const rx of cancelRegexps()) {
		const m = rx.re.exec(e.title);
		if (m && m[0] !== '') {
			e.cancelled = true;
			if (/verschoben|postponed/i.test(m[0])) e.postponed = true;
			return;
		}
	}
}

function cancelRegexps() {
	if (!CANCEL_RE) {
		CANCEL_RE = [
			mustRegexp(
				'(?i)^\\s*(?:\\+{2,3}\\s*' +
					CANCEL_WORDS +
					'!?\\s*\\+{2,3}|[\\[(]\\s*' +
					CANCEL_WORDS +
					'!?\\s*[\\])]|' +
					CANCEL_WORDS +
					'\\s*[:!])',
			),
			mustRegexp(
				'(?i)(?:[\\[(]\\s*' +
					CANCEL_WORDS +
					'!?\\s*[\\])]|[-–—:]\\s*' +
					CANCEL_WORDS +
					'!?|\\+{2,3}\\s*' +
					CANCEL_WORDS +
					'!?\\s*\\+{2,3})\\s*$',
			),
			mustRegexp('^\\s*(?:ABGESAGT|ENTFÄLLT|FÄLLT AUS|VERSCHOBEN|CANCELLED|CANCELED|POSTPONED)\\s+[-–—]?\\s*\\S'),
		];
	}
	return CANCEL_RE;
}

function keptImage(raw, allowed) {
	if (!allowed || raw === '') return '';
	const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/?#]*)([\s\S]*)$/.exec(trimSpace(raw));
	if (m?.[1].toLowerCase() !== 'https' || !m[2] || m[2].indexOf('@') >= 0) return '';
	return `https://${m[2]}${m[3]}`;
}

const MATCH_FIELDS = ['title', 'location', 'organizer', 'category', 'description'];

function fieldValue(e, field) {
	switch (field) {
		case 'title':
			return e.title;
		case 'location':
			return `${e.location.name} ${e.location.address}`;
		case 'organizer':
			return e.organizer;
		case 'category':
			return e.category;
		case 'description':
			return e.description;
		default:
			return '';
	}
}

function compileMatchRules(kind, rules, warnings) {
	const out = [];
	(rules || []).forEach((r) => {
		if (MATCH_FIELDS.indexOf(r.field) < 0) {
			warnings.push(
				kind +
					': unknown field “' +
					r.field +
					'” (title, location, organizer, category, description); the core skips the rule.',
			);
			return;
		}
		const rx = goRegexp(String(r.regex || ''));
		if (rx.error) {
			warnings.push(
				kind +
					' “' +
					r.regex +
					'”: ' +
					(rx.error.kind === 'go'
						? `invalid in Go, the core skips the rule (${rx.error.message}).`
						: `${rx.error.message}; the rule is skipped here.`),
			);
			return;
		}
		out.push({ field: r.field, rx: rx, regex: r.regex, category: r.category });
	});
	return out;
}

function categoryKey(name) {
	return trimSpace(name).toLowerCase();
}

function keySet(names) {
	if (!names?.length) return null;
	const set = {};
	names.forEach((n) => {
		set[categoryKey(n)] = true;
	});
	return set;
}

function uniqueCategories(names) {
	const seen = {};
	const out = [];
	names.forEach((n) => {
		n = trimSpace(n);
		if (n === '' || seen[categoryKey(n)]) return;
		seen[categoryKey(n)] = true;
		out.push(n);
	});
	return out;
}

function anyIn(set, names) {
	if (!set) return false;
	if (!names.length) return !!set[''];
	return names.some((n) => set[categoryKey(n)]);
}

/* withCommonFilters: what the core keeps, and why it drops the rest */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
function applyFilters(rows, cfg, ctx, warnings) {
	const today = localParts(ctx.now, ctx.tz)[0];
	let maxDate = '';
	if (cfg.daysAhead > 0) {
		const [y, mo, d] = today.split('-').map(Number);
		const w = normalizedWall({ year: y, month: mo, day: d + Number(cfg.daysAhead) });
		maxDate = `${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`;
	}
	const map = {};
	Object.keys(cfg.categoryMap || {}).forEach((k) => {
		map[categoryKey(k)] = cfg.categoryMap[k];
	});
	const f = cfg.categoryFilter || {};
	const deny = keySet(f.deny);
	const allow = keySet(f.allow);
	const include = keySet(f.include);
	const exclude = keySet(f.exclude);
	const attrs = {};
	Object.keys(cfg.categoryAttributes || {}).forEach((k) => {
		attrs[categoryKey(k)] = cfg.categoryAttributes[k] || {};
	});
	const allowed = Array.isArray(cfg.categories) && cfg.categories.length ? cfg.categories : null;
	const categoryRules = compileMatchRules(
		'categoryRules',
		(cfg.categoryRules || []).filter((r) => {
			if (trimSpace(String(r.category || ''))) return true;
			warnings.push(`categoryRules: rule “${r.regex}” on “${r.field}” has no category; the core skips it.`);
			return false;
		}),
		warnings,
	);
	const includeRules = compileMatchRules('include', cfg.include, warnings);
	const excludeRules = compileMatchRules('exclude', cfg.exclude, warnings);
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	rows.forEach((row) => {
		const e = Object.assign({}, row.event, {
			location: Object.assign({}, row.event.location),
			price: Object.assign({}, row.event.price),
		});
		row.kept = e;
		row.dropped = '';
		if (row.outside) {
			row.dropped =
				'outside the iCalendar fetch window (today and the next ' +
				(cfg.daysAhead > 0 ? cfg.daysAhead : 180) +
				' days)';
			return;
		}
		// an event over several days stays as long as its last day is ahead
		if (e.date !== '' && (row.lastDay || e.date) < today) {
			row.dropped = 'in the past';
			return;
		}
		if (maxDate !== '' && e.date > maxDate) {
			row.dropped = `after daysAhead (${maxDate})`;
			return;
		}
		markCancelledByTitle(e);
		if (e.postponed) e.cancelled = true;
		e.image = keptImage(e.image, !!cfg.images);
		if (e.place === '') e.place = cfg.place || '';
		let names = e.categories?.length ? e.categories : [];
		if (!names.length && e.category !== '')
			names = cfg.categorySeparator ? e.category.split(cfg.categorySeparator) : [e.category];
		names = uniqueCategories(names);
		if (anyIn(deny, names) && !anyIn(allow, names)) {
			row.dropped = 'categoryFilter.deny';
			return;
		}
		names.forEach((n) => {
			if (attrs[categoryKey(n)] && attrs[categoryKey(n)].familyFriendly) e.familyFriendly = true;
		});
		let kept = [];
		let main = '';
		names.forEach((n) => {
			const k = categoryKey(n);
			if ((include && !include[k]) || exclude?.[k]) return;
			if (Object.hasOwn(map, k)) {
				n = map[k];
				if (main === '') main = n;
			}
			kept.push(n);
		});
		kept = uniqueCategories(kept);
		if (main === '' && kept.length) main = kept[0];
		e.category = main;
		e.categories = kept;
		for (const r of categoryRules) {
			if (matchString(r.rx, fieldValue(e, r.field))) {
				e.category = trimSpace(r.category);
				row.rule = `${r.field} ~ ${r.regex}`;
				break;
			}
		}
		if (allowed && allowed.indexOf(e.category) < 0) {
			row.dropped = `“categories” doesn’t list “${e.category}”`;
			return;
		}
		if (includeRules.length && !includeRules.some((r) => matchString(r.rx, fieldValue(e, r.field)))) {
			row.dropped = 'no include rule matches';
			return;
		}
		const ex = excludeRules.find((r) => matchString(r.rx, fieldValue(e, r.field)));
		if (ex) row.dropped = `exclude rule ${ex.field} ~ ${ex.regex}`;
	});
}

/* ---------- presets (config/presets.go) ---------- */

const STRUCT_KEYS = ['mapping', 'categoryFilter', 'forEach'];
const MAP_KEYS = ['extract', 'categoryMap', 'categoryAttributes', 'params'];

function fillPlaceholders(node, values) {
	if (typeof node === 'string') return Object.keys(values).reduce((s, ph) => s.split(ph).join(values[ph]), node);
	if (Array.isArray(node)) return node.map((x) => fillPlaceholders(x, values));
	if (isMap(node)) {
		const out = {};
		Object.keys(node).forEach((k) => {
			out[k] = fillPlaceholders(node[k], values);
		});
		return out;
	}
	return node;
}

/* the source config the core builds from a preset and the file: the
   file decoded on top of the rendered preset */
function expandPreset(obj, preset) {
	const given = obj.params || {};
	Object.keys(given).forEach((k) => {
		if (!(k in (preset.params || {}))) throw new SourceError(`preset “${preset.name}” has no parameter “${k}”.`);
	});
	const values = {};
	const missing = [];
	Object.keys(preset.params || {}).forEach((k) => {
		const def = preset.params[k];
		const v = trimSpace(String(given[k] || '')) || def.default || '';
		if (v === '' && def.required) missing.push(k);
		values[`{${k}}`] = v;
	});
	if (missing.length)
		throw new SourceError(`preset “${preset.name}”: missing parameter(s) ${missing.sort().join(', ')}.`);
	const base = fillPlaceholders(JSON.parse(JSON.stringify(preset.source || {})), values);
	Object.keys(obj).forEach((k) => {
		const v = obj[k];
		if (STRUCT_KEYS.indexOf(k) >= 0 && isMap(base[k]) && isMap(v)) {
			const merged = Object.assign({}, base[k]);
			Object.keys(v).forEach((f) => {
				merged[f] = isMap(merged[f]) && isMap(v[f]) && k === 'mapping' ? Object.assign({}, merged[f], v[f]) : v[f];
			});
			base[k] = merged;
		} else if (MAP_KEYS.indexOf(k) >= 0 && isMap(base[k]) && isMap(v)) {
			base[k] = Object.assign({}, base[k], v);
		} else {
			base[k] = v;
		}
	});
	return base;
}

/* ---------- run ---------- */

/* the JSON the core writes for an event (model.Event, before writer
   assigns id and source) */
function coreJSON(e) {
	const out = { id: '', title: e.title, description: e.description, category: e.category };
	if (e.categories?.length) out.categories = e.categories.slice();
	out.date = e.date;
	out.startTime = e.startTime;
	out.endTime = e.endTime;
	out.location = { name: e.location.name };
	if (e.location.address) out.location.address = e.location.address;
	if (e.location.lat !== undefined) {
		out.location.lat = e.location.lat;
		out.location.lng = e.location.lng;
	}
	out.price = { free: e.price.free, amount: e.price.amount };
	if (e.price.advance !== undefined) out.price.advance = e.price.advance;
	if (e.price.door !== undefined) out.price.door = e.price.door;
	if (e.organizer) out.organizer = e.organizer;
	if (e.url) out.url = e.url;
	if (e.image) out.image = e.image;
	out.ticketRequired = e.ticketRequired;
	out.registrationRequired = e.registrationRequired;
	out.familyFriendly = e.familyFriendly;
	out.cancelled = e.cancelled;
	if (e.postponed) out.postponed = true;
	if (e.soldOut) out.soldOut = true;
	if (e.place) out.place = e.place;
	return out;
}

/* The core compiles the regexes of the mapping, the price rule and the
   filter rules before it reads an item (core #227), and a regex that is
   invalid in Go fails the source, even if no item reaches it. */
function checkRegexes(cfg) {
	const bad = (where, src) => {
		if (!src) return;
		const rx = goRegexp(String(src));
		if (rx.error && rx.error.kind === 'go') throw new SourceError(`${where}: ${rx.error.message}`);
	};
	const m = cfg.mapping || {};
	Object.keys(m).forEach((field) => {
		const rule = m[field];
		if (!rule || typeof rule !== 'object') return;
		bad(`mapping ${field}: regex`, rule.regex);
		if (field === 'price') {
			['amountRegex', 'advanceRegex', 'doorRegex'].forEach((k) => bad(`mapping price: ${k}`, rule[k]));
		}
	});
	['include', 'exclude', 'categoryRules'].forEach((kind) => {
		(Array.isArray(cfg[kind]) ? cfg[kind] : []).forEach((r) => bad(`${kind} “${r?.regex}”`, r?.regex));
	});
}

/* Runs cfg (a source file's content) against sample. opts: tz (IANA
   zone, default Europe/Berlin), now (ms), presets ({ name: preset }),
   window ({ from, to } in ms: drop iCal dates outside, as the core does;
   default: keep them and say so).

   Returns { type, columns, rows: [{ item, event, notes, kept, dropped }],
   error, warnings }: item is what the mapping reads (the extracted values
   for html), event the mapped event, kept the event after the filters
   and dropped why the core would drop it ('' if kept). */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function run(cfg, sample, opts) {
	opts = opts || {};
	const result = { type: '', columns: null, rows: [], error: '', warnings: [] };
	let tz = opts.tz || DEFAULT_TZ;
	if (!validTimeZone(tz)) {
		result.warnings.push(`Unknown time zone “${tz}”; using ${DEFAULT_TZ}.`);
		tz = DEFAULT_TZ;
	}
	const now = opts.now === undefined ? Date.now() : opts.now;
	const ctx = { tz: tz, now: now };
	try {
		if (cfg.preset) {
			const preset = opts.presets?.[cfg.preset];
			if (!preset) throw new SourceError(`The preset “${cfg.preset}” is not known to this version of the config UI.`);
			cfg = expandPreset(cfg, preset);
		}
		const type = cfg.type || '';
		result.type = type;
		checkRegexes(cfg);
		if (cfg.authEnv) {
			result.warnings.push(
				'The core fetches this source with the credentials from ' +
					cfg.authEnv +
					'; the test mode never fetches and never uses credentials. Paste a sample you fetched yourself with the publisher’s login.',
			);
		}
		if (cfg.steps || cfg.forEach || /\{(today|until|[a-zA-Z]+)\}/.test(cfg.url || '')) {
			result.warnings.push(
				'The core first makes the requests of “steps”/“forEach”; paste the response of the main request, the one whose items become events.',
			);
		}
		if (type === 'html' || type === 'json' || type === 'rss') {
			const items =
				type === 'html' ? htmlItems(sample, cfg, result) : type === 'json' ? jsonItems(sample, cfg) : rssItems(sample);
			result.rows = items.map((item) => {
				const built = buildEvent(item, cfg.mapping, ctx);
				return { item: item, event: built.event, notes: built.notes, lastDay: built.lastDay };
			});
		} else if (type === 'ical') {
			if (opts.window) {
				ctx.from = opts.window.from;
				ctx.to = opts.window.to;
				ctx.window = true;
			} else {
				const today = wallAt(now, tz);
				ctx.from = wallToInstant({ year: today.year, month: today.month, day: today.day, hour: 0, min: 0, sec: 0 }, tz);
				ctx.to = wallToInstant(
					{
						year: today.year,
						month: today.month,
						day: today.day + (cfg.daysAhead > 0 ? Number(cfg.daysAhead) : 180) + 1,
						hour: 0,
						min: 0,
						sec: 0,
					},
					tz,
				);
			}
			result.rows = icalEvents(sample, cfg, ctx, result);
		} else if (type === 'wcs') {
			throw new SourceError(
				'The test mode doesn’t cover WCS sources: the core asks the WordPress plugin for the events of each week.',
			);
		} else if (type === 'openlitfass') {
			throw new SourceError(
				'The test mode doesn’t cover openLitfass sources: the core reads the other instance’s data/events.json as it is.',
			);
		} else {
			throw new SourceError(`Unknown source type “${type}”.`);
		}
		applyFilters(result.rows, cfg, ctx, result.warnings);
	} catch (e) {
		if (!(e instanceof SourceError)) throw e;
		result.error = e.message;
	}
	return result;
}

// exposed for the tests
const internals = {
	goRegexp: goRegexp,
	regexValue: regexValue,
	parseLayout: parseLayout,
	toInstant: toInstant,
	localParts: localParts,
	inferYear: inferYear,
	formatFloat: formatFloat,
	cleanText: cleanText,
	cleanMultiline: cleanMultiline,
	unescapeHTML: unescapeHTML,
	parseSelector: parseSelector,
	parseDateRange: parseDateRange,
	renderTemplate: renderTemplate,
	germanMonthsToEnglish: germanMonthsToEnglish,
	wallToInstant: wallToInstant,
	parseJSONKeepNumbers: parseJSONKeepNumbers,
	getString: getString,
	getFloat: getFloat,
	getBool: getBool,
	safeURL: safeURL,
	goParseFloat: goParseFloat,
	parseGeo: parseGeo,
	resolveCoords: resolveCoords,
};

export { coreJSON, expandPreset, internals, run };
