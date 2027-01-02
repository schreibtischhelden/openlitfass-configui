/* openLitfass config: the path data of an icon, as typed or pasted. */

/* SVG path data from a textarea: one path per line, or a pasted <svg>
   (e.g. from Tabler Icons) whose <path d="…"> are taken over. */
function parseIcon(text) {
	const source = String(text || '').trim();
	if (!source) return { paths: [], other: 0 };
	if (source.indexOf('<') >= 0) {
		const doc = new DOMParser().parseFromString(
			source.indexOf('<svg') >= 0 ? source : `<svg xmlns="http://www.w3.org/2000/svg">${source}</svg>`,
			'image/svg+xml',
		);
		const paths = Array.from(doc.querySelectorAll('path'), (p) => (p.getAttribute('d') || '').trim()).filter(
			(d) => d && !/^M0 0h24v24H0(V0)?z$/i.test(d),
		);
		const other = doc.querySelectorAll('circle, rect, line, polyline, polygon, ellipse').length;
		return { paths: paths, other: other };
	}
	return {
		paths: source
			.split(/\n+/)
			.map((line) => line.trim())
			.filter(Boolean),
		other: 0,
	};
}

export { parseIcon };
