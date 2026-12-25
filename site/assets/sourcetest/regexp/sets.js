/* Go's regexp/syntax: the character sets of escapes and classes, written
   as JavaScript class text. */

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

export { complement, GENERAL_CATEGORIES, hexEscape, POSIX, rangesToClass, SPACE_RANGES };
