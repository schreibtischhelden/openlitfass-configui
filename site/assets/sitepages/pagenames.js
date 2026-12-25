/* openLitfass config: the Pages page: what its file name is checked for.
   No DOM. */

/**
 * @param {string} name the file name as typed, without ".md"
 * @param {string | null} path the file of that name, null if the name
 *   cannot be the name of a page
 * @param {boolean} taken whether another file of the loaded instance has
 *   that path
 * @returns {string[]}
 */
function pageNameProblems(name, path, taken) {
	if (!name) return ['Give the page a file name, e.g. “impressum”.'];
	if (!path) {
		return [
			`“${name}” cannot be the name of a page: use letters, digits, “-” and “_”, best in lower case; no spaces, slashes or umlauts.`,
		];
	}
	if (!taken) return [];
	return [
		`“${path}” already exists in the loaded instance. Choose another file name; until then the changes are not saved there.`,
	];
}

/* "a exists … it" or "a and b exist … them" */
function replaceQuestion(existing) {
	const one = existing.length === 1;
	return `${existing.join(' and ')} already ${one ? 'exists' : 'exist'} in the loaded instance. Replace ${one ? 'it' : 'them'}?`;
}

export { pageNameProblems, replaceQuestion };
