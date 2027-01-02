/* openLitfass config: the named day lists of holidays.json. Pure
   functions, no DOM. */
import { parseDay } from './days.js';

/* the named lists of a holidays.json object (only array values count) */
function dayLists(obj) {
	const lists = {};
	Object.keys(obj || {}).forEach((name) => {
		if (Array.isArray(obj[name])) lists[name] = obj[name].map(String);
	});
	return lists;
}

/* lists that include themselves, directly or through another list: per
   cycle, the names it goes through, the first one again at the end */
function listCycles(lists) {
	const cycles = [];
	const reported = {};
	const walk = (name, path) => {
		if (path.indexOf(name) >= 0) {
			const cycle = path.slice(path.indexOf(name)).concat([name]);
			const key = cycle.slice(0, -1).slice().sort().join('\n');
			if (!reported[key]) {
				reported[key] = true;
				cycles.push(cycle);
			}
			return;
		}
		lists[name].forEach((entry) => {
			if (entry.trim() in lists) walk(entry.trim(), path.concat([name]));
		});
	};
	Object.keys(lists).forEach((name) => walk(name, []));
	return cycles;
}

/** @typedef {{ path: string, code: string, values?: Record<string, string> }} ListCause */

/* what is wrong with the name and the entries of one list */
/** @returns {ListCause[]} */
function listProblems(name, lists) {
	const days = lists[name];
	const found = (code, value) => ({ path: name, code, values: { value } });
	const p = parseDay(name) ? [found('list-name', name)] : [];
	if (days.some((day) => day.trim() === name)) p.push(found('list-self', name));
	const unknown = days.filter((day) => !parseDay(day) && !(day.trim() in lists));
	return p.concat(unknown.map((day) => found('day-entry', day)));
}

/* what the core would reject in holidays.json: names that look like a
   day, values that are no list, unknown entries, lists that include
   themselves. A problem's path is the name of the list. */
function dayListProblems(obj) {
	const lists = dayLists(obj);
	const problems = Object.keys(obj || {}).flatMap((name) => {
		if (name in lists) return listProblems(name, lists);
		/** @type {ListCause[]} */
		const p = [{ path: name, code: 'list' }];
		if (parseDay(name)) p.push({ path: name, code: 'list-name', values: { value: name } });
		return p;
	});
	// a list in itself is reported above
	const cycles = listCycles(lists).filter((cycle) => cycle.length > 2);
	return problems.concat(
		cycles.map((cycle) => ({ path: cycle[0], code: 'list-cycle', values: { chain: cycle.join(' → ') } })),
	);
}

export { dayListProblems, dayLists, listCycles };
