/* Go's regexp: compiled patterns and their methods. */
import { RegexError } from './error.js';
import { translateRegexp } from './syntax.js';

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

function replaceAll(rx, s, repl) {
	const re = new RegExp(rx.re.source, `${rx.re.flags}g`);
	return s.replace(re, repl);
}

export { goRegexp, matchString, mustRegexp, replaceAll };
