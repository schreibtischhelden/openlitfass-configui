/* openLitfass config: holidays.json: what the schema alone cannot say about a
   file: names, entries and lists that include themselves. No DOM. */
import { dayListProblems } from '../../daylists.js';
import { messageOf } from '../../messages.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

/* a name that looks like a day, and a list that contains itself, keep the
   entry from being saved */
const FLAGS = { 'list-name': { blocks: true, ofName: true }, 'list-self': { blocks: true } };

/**
 * A name must not look like a day, an entry is a day or a list, and no list
 * includes itself.
 *
 * @param {Record<string, unknown>} file
 * @returns {Problem[]}
 */
function holidaysRules(file) {
	return (
		dayListProblems(file)
			// the form checks the type of the value
			.filter(({ code }) => code !== 'list')
			.map((problem) => ({
				path: problem.path,
				text: messageOf('holidays', problem, file),
				...FLAGS[problem.code],
			}))
	);
}

export { holidaysRules };
