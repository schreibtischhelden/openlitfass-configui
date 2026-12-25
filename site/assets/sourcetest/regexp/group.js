/* Go's regexp/syntax: groups, named groups, flags and alternation. */
import { RegexError } from './error.js';
import { goErr, top } from './parser.js';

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

/* (?flags) or (?flags: ; returns [flags, closer, next index] */
function readFlags(p, start) {
	let j = start;
	let neg = false;
	const set = {};
	for (; j < p.n; j++) {
		const c = p.chars[j];
		if (c === ')' || c === ':') return [set, c, j + 1];
		if (c === '-') {
			if (neg) break;
			neg = true;
			continue;
		}
		if ('imsU'.indexOf(c) < 0) break;
		set[c] = !neg;
	}
	const bad = p.chars.slice(start - 2, Math.min(p.n, j + 1)).join('');
	throw goErr(p, `invalid or unsupported Perl syntax: \`${bad}\``);
}

/* the start of a JavaScript modifier group for the change of i and m, or '' */
function modifierGroup(from, to) {
	let on = '';
	let off = '';
	['i', 'm'].forEach((f) => {
		if (to[f] && !from[f]) on += f;
		if (!to[f] && from[f]) off += f;
	});
	if (!on && !off) return '';
	const change = `?${on}${off ? `-${off}` : ''}`;
	if (!jsModifiers()) throw new RegexError('js', `this browser can’t apply (${change}) to part of a pattern`);
	return `(${change}:`;
}

function push(p, flags, open) {
	p.stack.push({ flags: flags, wraps: [] });
	p.out += open;
}

/* (?P<name> or (?<name> at p.chars[p.i] */
function namedGroup(p, rest) {
	const start = p.i + 2 + (rest.startsWith('P') ? 2 : 1);
	const end = p.chars.indexOf('>', start);
	const name = end < 0 ? '' : p.chars.slice(start, end).join('');
	if (!/^[A-Za-z0-9_]+$/.test(name))
		throw goErr(p, `invalid named capture: \`${p.chars.slice(p.i, end + 1).join('')}\``);
	if (name in p.names) throw goErr(p, `duplicate capture group name: \`${name}\``);
	p.groups++;
	p.names[name] = p.groups;
	push(p, Object.assign({}, top(p).flags), '(');
	p.i = end + 1;
}

/* (?flags: opens a group; (?flags) holds to the end of the current one */
function flagGroup(p) {
	const [set, closer, next] = readFlags(p, p.i + 2);
	const flags = Object.assign({}, top(p).flags, set);
	const mod = modifierGroup(top(p).flags, flags);
	if (closer === ':') {
		push(p, flags, mod || '(?:');
	} else {
		top(p).flags = flags;
		if (mod) {
			top(p).wraps.push(mod);
			p.out += mod;
		}
	}
	p.i = next;
}

/* at p.chars[p.i] === '(' */
function openGroup(p) {
	if (p.chars[p.i + 1] !== '?') {
		p.groups++;
		push(p, Object.assign({}, top(p).flags), '(');
		p.i++;
		return;
	}
	const rest = p.chars.slice(p.i + 2, p.i + 4).join('');
	if (rest.startsWith('P<') || (rest.startsWith('<') && rest !== '<=' && rest !== '<!')) {
		namedGroup(p, rest);
	} else if (rest.startsWith(':')) {
		push(p, Object.assign({}, top(p).flags), '(?:');
		p.i += 3;
	} else {
		if (/^[=!>]|^<[=!]/.test(rest)) throw goErr(p, `invalid or unsupported Perl syntax: \`(?${rest}\``);
		flagGroup(p);
	}
}

/* at p.chars[p.i] === ')' */
function closeGroup(p) {
	if (p.stack.length === 1) throw goErr(p, `unexpected ): \`${p.src}\``);
	p.out += `${')'.repeat(top(p).wraps.length)})`;
	p.stack.pop();
	p.i++;
}

/* at p.chars[p.i] === '|': the flags of (?flags) hold in the next branch too */
function alternate(p) {
	const wraps = top(p).wraps;
	p.out += `${')'.repeat(wraps.length)}|${wraps.join('')}`;
	p.i++;
}

export { alternate, closeGroup, openGroup };
