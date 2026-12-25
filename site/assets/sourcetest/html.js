/* Go's html.UnescapeString. */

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

/* &#…; and &#x…;: num is "&#" or "&#x", name what follows it */
function numericEntity(all, num, name) {
	const hex = num.length === 2;
	const digits = (hex ? /^[0-9A-Fa-f]*/ : /^[0-9]*/).exec(name)[0];
	if (!digits) return all;
	let cp = parseInt(digits, hex ? 16 : 10);
	if (cp >= 0x80 && cp <= 0x9f) cp = REPLACEMENT_TABLE[cp - 0x80];
	else if (cp === 0 || (cp >= 0xd800 && cp <= 0xdfff) || cp > 0x10ffff) cp = 0xfffd;
	const used = `&${num}${digits}${all.endsWith(';') && name === digits ? ';' : ''}`;
	return String.fromCodePoint(cp) + all.slice(used.length);
}

function namedEntity(all, name) {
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
}

function unescapeHTML(s) {
	if (s.indexOf('&') < 0) return s;
	return s.replace(/&(#[xX]?)?([0-9A-Za-z]*);?/g, (all, num, name) =>
		num ? numericEntity(all, num, name) : namedEntity(all, name),
	);
}

export { unescapeHTML };
