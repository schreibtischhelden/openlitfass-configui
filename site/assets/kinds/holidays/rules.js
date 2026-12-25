/* openLitfass config: holidays.json: what the schema alone cannot say about a
   file: names, entries and lists that include themselves. No DOM. */
import { cycleText, dayLists, listCycles } from '../../daylists.js';
import { parseDay } from '../../days.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

/* what is wrong with the name and the entries of one list */
function listProblems(name, days, lists) {
	const problems = [];
	if (parseDay(name))
		problems.push({
			path: name,
			text: `The name “${name}” looks like a day; pick another name.`,
			blocks: true,
			ofName: true,
		});
	if (days.some((day) => day.trim() === name))
		problems.push({ path: name, text: 'A list cannot contain itself.', blocks: true });
	for (const day of days) {
		if (!parseDay(day) && !Object.hasOwn(lists, day.trim()))
			problems.push({ path: name, text: `“${day}” is neither a day (YYYY-MM-DD, MM-DD, *-DD, easter±N) nor a list.` });
	}
	return problems;
}

/**
 * A name must not look like a day, an entry is a day or a list, and no list
 * includes itself.
 *
 * @param {Record<string, unknown>} file
 * @returns {Problem[]}
 */
function holidaysRules(file) {
	const lists = dayLists(file);
	const own = Object.entries(lists).flatMap(([name, days]) => listProblems(name, days, lists));
	// a list in itself is reported above
	const cycles = listCycles(lists).filter((cycle) => cycle.length > 2);
	return [...own, ...cycles.map((cycle) => ({ path: cycle[0], text: cycleText(cycle) }))];
}

export { holidaysRules };
