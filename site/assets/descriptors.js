/* openLitfass config: field descriptors, which map the fields of a form to
   the keys of a JSON file. No DOM. */

/** @typedef {{ name: string, [option: string]: any }} Field one field of a form */

/* A field descriptor maps one form field to a JSON key:
     { name, key, type, hint, placeholder, attrs, datalist }
   type: text (default), raw (not trimmed), int, number,
   list (comma-separated), lines (one per line), icon,
   bool (single checkbox), boolon (single checkbox for a key that defaults
   to true: written only as false), choices (checkbox group -> array),
   flags (checkbox group -> one Boolean per option), meta (not in JSON). */

function topKeys(descs) {
	const keys = [];
	descs.forEach((d) => {
		if (d.type === 'meta') return;
		if (d.type === 'flags') Object.keys(d.flags).forEach((label) => keys.push(d.flags[label].split('.')[0]));
		else keys.push((d.key || d.name).split('.')[0]);
	});
	return keys;
}

export { topKeys };
