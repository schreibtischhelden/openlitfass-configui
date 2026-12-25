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

const cycleText = (cycle) => `The list “${cycle[0]}” includes itself (${cycle.join(' → ')}).`;

/* what the core would reject in holidays.json: names that look like a
   day, values that are no list, unknown entries, lists that include
   themselves */
function dayListProblems(obj) {
	const problems = [];
	const lists = dayLists(obj);
	Object.keys(obj || {}).forEach((name) => {
		if (!Array.isArray(obj[name])) problems.push(`“${name}” is not a list of days.`);
		if (parseDay(name)) problems.push(`The list name “${name}” looks like a day; pick another name.`);
	});
	Object.keys(lists).forEach((name) => {
		lists[name].forEach((entry) => {
			if (!parseDay(entry) && !(entry.trim() in lists))
				problems.push(`“${name}”: “${entry}” is neither a day (YYYY-MM-DD, MM-DD, *-DD, easter±N) nor a list.`);
		});
	});
	return problems.concat(listCycles(lists).map(cycleText));
}

export { cycleText, dayListProblems, dayLists, listCycles };
