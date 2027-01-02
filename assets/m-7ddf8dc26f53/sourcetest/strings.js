/* Go's strings and unicode: what differs from JavaScript. */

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

export { equalFold, fields, GO_SPACE, GO_SPACE_RUN, trimSet, trimSpace, utf8Length };
