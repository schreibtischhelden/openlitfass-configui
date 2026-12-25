/* openLitfass config: texts of form fields: lists in one text, names made
   from a text. No DOM. */

function splitList(text) {
	return String(text)
		.split(',')
		.map((part) => part.trim())
		.filter(Boolean);
}

function slug(text) {
	return String(text)
		.toLowerCase()
		.replace(/ä/g, 'ae')
		.replace(/ö/g, 'oe')
		.replace(/ü/g, 'ue')
		.replace(/ß/g, 'ss')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/* one name per line, because source categories may contain commas; the
   line "" stands for the empty name */
function splitLines(text) {
	return String(text)
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean)
		.map((line) => (line === '""' ? '' : line));
}

function joinLines(list) {
	return list.map((name) => (name === '' ? '""' : name)).join('\n');
}

function short(text, max) {
	const s = String(text || '');
	return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function fileStem(name) {
	return String(name || '').replace(/\.json$/i, '');
}

export { fileStem, joinLines, short, slug, splitLines, splitList };
