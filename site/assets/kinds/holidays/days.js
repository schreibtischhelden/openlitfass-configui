/* openLitfass config: holidays.json: the days a day list stands for in a
   year. No DOM. */
import { parseDay } from '../../corecheck.js';

function easterSunday(year) {
	const a = year % 19,
		b = Math.floor(year / 100),
		c = year % 100;
	const d = Math.floor(b / 4),
		e = b % 4,
		f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4),
		k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	return new Date(Date.UTC(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}

/* the days of `entries` in `year`, as sorted UTC dates; lists are
   followed, unknown entries and cycles are skipped */
function daysInYear(entries, lists, year) {
	const out = {};
	const add = (date) => {
		if (date.getUTCFullYear() === year) out[date.getTime()] = date;
	};
	const walk = (list, path) =>
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
		list.forEach((entry) => {
			const name = String(entry).trim();
			if (name in lists) {
				if (path.indexOf(name) < 0) walk(lists[name], path.concat([name]));
				return;
			}
			const p = parseDay(name);
			if (!p) return;
			if (p.kind === 'once' && p.year === year) add(new Date(Date.UTC(year, p.month - 1, p.day)));
			if (p.kind === 'yearly') {
				const date = new Date(Date.UTC(year, p.month - 1, p.day));
				if (date.getUTCDate() === p.day) add(date);
			}
			if (p.kind === 'monthly') {
				for (let month = 0; month < 12; month++) {
					const date = new Date(Date.UTC(year, month, p.day));
					if (date.getUTCDate() === p.day) add(date);
				}
			}
			if (p.kind === 'easter') {
				const date = easterSunday(year);
				date.setUTCDate(date.getUTCDate() + p.offset);
				add(date);
			}
		});
	walk(entries, []);
	return Object.keys(out)
		.map((t) => out[t])
		.sort((x, y) => x - y);
}

function listsOf(items) {
	const lists = {};
	items.forEach((item) => {
		lists[item.name] = item.days || [];
	});
	return lists;
}

export { daysInYear, easterSunday, listsOf };
