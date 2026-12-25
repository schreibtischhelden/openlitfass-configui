/* openLitfass config: names made from a text, texts cut short. No DOM. */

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

function short(text, max) {
	const s = String(text || '');
	return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function fileStem(name) {
	return String(name || '').replace(/\.json$/i, '');
}

export { fileStem, short, slug };
