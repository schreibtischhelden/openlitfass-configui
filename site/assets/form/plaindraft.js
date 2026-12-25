/* The draft of a page without a file of the core (Docker Compose, legal
   pages). It holds the values of the form. Older drafts, from before these
   forms were built from the schema, hold the texts of the inputs under the
   same names. No DOM. */

/** @typedef {import('../schema/resolve.js').Field} Field */

/** @param {Field} field @param {string} text */
function valueFrom({ control, choices }, text) {
	if (control === 'number') return text.trim() && Number.isFinite(Number(text)) ? Number(text) : undefined;
	if (control === 'lines') return text.split('\n').filter((line) => line.trim());
	// an older select had a choice of its own for "not set"
	if (control === 'select') return choices.includes(text) ? text : undefined;
	return text;
}

/**
 * The values of a draft, for `load` of the form; `{}` for one that is no
 * object.
 *
 * @param {import('../schema/resolve.js').Schema} schema
 * @param {any} draft
 */
export function fromDraft({ root }, draft) {
	const values = Object.entries(root.fields).map(([name, field]) => {
		const value = draft?.[name];
		return [name, typeof value === 'string' ? valueFrom(field, value) : value];
	});
	return Object.fromEntries(values.filter(([, value]) => value !== undefined && value !== null && value !== ''));
}
