/* openLitfass config: references that point nowhere and the files that use
   a name: what a form reports about the categories and places of its file.
   No DOM. */

/* the paths of the files that use one of the values; refs: [{ path, value }] */
function filesUsing(refs, value) {
	const values = [].concat(value);
	return refs
		.filter((r) => values.indexOf(r.value) >= 0)
		.map((r) => r.path)
		.filter((p, i, all) => all.indexOf(p) === i);
}

/* the names of the categories of a categories.json */
function categoryNamesOf(obj) {
	return obj.categories.map((c) => c.name).filter(Boolean);
}

/* the ids and refs of the places of a places.json */
function placeKeysOf(obj) {
	const keys = [];
	obj.places.forEach((pl) => {
		if (pl.id) keys.push(pl.id);
		(pl.refs || []).forEach((r) => keys.push(r));
	});
	return keys;
}

/**
 * References to categories and places the instance does not have.
 *
 * @param {{ where: string, value: string }[]} catRefs
 * @param {{ where: string, value: string }[]} placeRefs
 * @param {{ names: string[], from: string } | null} cats the known categories, null if unknown
 * @param {{ names: string[], from: string } | null} places the known places, null if unknown
 * @returns {string[]}
 */
function missingRefs(catRefs, placeRefs, cats, places) {
	const p = [];
	if (cats) {
		catRefs.forEach((r) => {
			if (r.value && cats.names.indexOf(r.value) < 0)
				p.push(`${r.where}: “${r.value}” is not a category in ${cats.from}; such events get the fallback icon.`);
		});
	} else if (catRefs.length) {
		p.push('The categories cannot be checked: load your instance on the start page, or fill in categories.json first.');
	}
	if (places) {
		placeRefs.forEach((r) => {
			if (r.value && places.names.indexOf(r.value) < 0)
				p.push(`${r.where}: “${r.value}” is not an id or ref in ${places.from}.`);
		});
	}
	return p;
}

export { categoryNamesOf, filesUsing, missingRefs, placeKeysOf };
