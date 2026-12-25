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
 * @param {{ path: string, value: string }[]} catRefs
 * @param {{ path: string, value: string }[]} placeRefs
 * @param {{ names: string[] } | null} cats the known categories, null if unknown
 * @param {{ names: string[] } | null} places the known places, null if unknown
 * @returns {import('./messages.js').Cause[]}
 */
function missingRefs(catRefs, placeRefs, cats, places) {
	const unknown = (refs, known, code) =>
		refs
			.filter(({ value }) => value && known.names.indexOf(value) < 0)
			.map(({ path, value }) => ({ path, code, values: { value } }));
	const p = [];
	if (cats) p.push(...unknown(catRefs, cats, 'category-unknown'));
	else if (catRefs.length) p.push({ path: catRefs[0].path, code: 'categories-unchecked' });
	if (places) p.push(...unknown(placeRefs, places, 'place-unknown'));
	return p;
}

export { categoryNamesOf, filesUsing, missingRefs, placeKeysOf };
