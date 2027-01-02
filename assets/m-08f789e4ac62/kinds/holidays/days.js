/* openLitfass config: holidays.json: the day lists of a file and the days a
   list stands for in a year. No DOM. */
import { parseDay } from '../../days.js';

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

/* the day of a month, unless the month does not have it */
function realDay(year, month, day) {
	const date = new Date(Date.UTC(year, month, day));
	return date.getUTCDate() === day ? [date] : [];
}

/* the dates one parsed day (corecheck.js, parseDay) stands for in a year */
function datesOf(p, year) {
	if (p.kind === 'once') return p.year === year ? [new Date(Date.UTC(year, p.month - 1, p.day))] : [];
	if (p.kind === 'yearly') return realDay(year, p.month - 1, p.day);
	if (p.kind === 'monthly') return Array.from({ length: 12 }, (_, month) => realDay(year, month, p.day)).flat();
	if (p.kind === 'easter') {
		const date = easterSunday(year);
		date.setUTCDate(date.getUTCDate() + p.offset);
		return [date];
	}
	return [];
}

/* the days of `entries` in `year`, as sorted UTC dates; lists are
   followed, unknown entries and cycles are skipped */
function daysInYear(entries, lists, year) {
	const out = {};
	const walk = (list, path) =>
		list.forEach((entry) => {
			const name = String(entry).trim();
			if (name in lists) {
				if (path.indexOf(name) < 0) walk(lists[name], path.concat([name]));
				return;
			}
			const p = parseDay(name);
			(p ? datesOf(p, year) : []).forEach((date) => {
				if (date.getUTCFullYear() === year) out[date.getTime()] = date;
			});
		});
	walk(entries, []);
	return Object.keys(out)
		.map((t) => out[t])
		.sort((x, y) => x - y);
}

/* the days as short texts for a table cell: all of them, and the first
   eight with the number of days when there are more */
function daysText(days) {
	const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const all = days.map((d) => format.format(d));
	return { all: all, shown: all.length > 8 ? `${all.slice(0, 8).join(', ')}, … (${all.length} days)` : all.join(', ') };
}

/* the entries of a list of the form, [] while it has none */
const entriesOf = (row) => (Array.isArray(row.value) ? row.value : []);

/* the lists of the rows of the form, as in the file */
const listsOf = (rows) => Object.fromEntries(rows.map((row) => [row.key, entriesOf(row)]));

const names = (entry, name) => String(entry).trim() === name;

/* the names of the lists that contain the list `name` */
function listsWith(rows, name) {
	return rows.filter((row) => entriesOf(row).some((entry) => names(entry, name))).map((row) => row.key);
}

/* renames a list in the lists that contain it */
function renameInLists(rows, from, to) {
	for (const row of rows) {
		if (entriesOf(row).some((entry) => names(entry, from)))
			row.value = row.value.map((entry) => (names(entry, from) ? to : entry));
	}
}

export { daysInYear, daysText, easterSunday, listsOf, listsWith, renameInLists };
