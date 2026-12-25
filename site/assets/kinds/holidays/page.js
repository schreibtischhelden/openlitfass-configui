/* openLitfass config: the page of holidays.json. */
import { el } from '../../elements.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import * as WS from '../../workspace.js';
import { daysInYear, listsOf } from './days.js';
import { DAY_LIST } from './fields.js';

function daysPreview(entries, lists, year) {
	const days = daysInYear(entries, lists, year);
	if (!days.length) return el('span', { class: 'cfg-muted', text: '–' });
	const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const all = days.map((d) => format.format(d));
	const shown = all.length > 8 ? `${all.slice(0, 8).join(', ')}, … (${all.length} days)` : all.join(', ');
	return el('span', { title: all.join('\n'), text: shown });
}

const spec = {
	file: 'holidays.json',
	keys: (obj) => Object.keys(WS.dayLists(obj)),
	init: (ctx) => {
		const year = new Date().getFullYear();
		const columns = [
			{ label: 'Name', render: (item) => el('code', { text: item.name }) },
			{ label: 'Days', render: (item) => (item.days || []).join(', ') },
			{ label: `In ${year}`, render: (item) => daysPreview(item.days || [], listsOf(ctx.list.items()), year) },
		];
		if (WS.active()) columns.push({ label: 'Used in', render: (item) => usedIn(WS.dayListRefs(), item.name) });
		ctx.list = listEditor(ctx, {
			anchor: 'list_name',
			descs: DAY_LIST,
			key: 'name',
			empty: 'No day lists yet. Add the first one above.',
			columns: columns,
			check: (item) => {
				if (WS.parseDay(item.name)) return `The name “${item.name}” looks like a day; pick another name.`;
				if ((item.days || []).some((d) => d.trim() === item.name)) return 'A list cannot contain itself.';
				return '';
			},
			onRename: (from, to, items) => {
				items.forEach((other) => {
					if (other.days) other.days = other.days.map((d) => (d.trim() === from ? to : d));
				});
				return renameElsewhere('day list', from, to, WS.dayListRefs(), WS.renameDayList);
			},
			removeNote: (item) => {
				const users = ctx.list
					.items()
					.filter((other) => (other.days || []).some((d) => d.trim() === item.name))
					.map((other) => other.name);
				const notes = [];
				if (users.length) notes.push(`It is part of ${users.join(', ')}.`);
				notes.push(removeNote(WS.dayListRefs(), item.name, 'An unknown name makes the whole inbox fail.'));
				return notes.filter(Boolean).join('\n');
			},
		});
	},
	build: (ctx) => {
		const obj = {};
		ctx.list.items().forEach((item) => {
			obj[item.name] = item.days || [];
		});
		return obj;
	},
	load: (ctx, obj) => {
		const lists = WS.dayLists(obj);
		ctx.list.set(Object.keys(lists).map((name) => ({ name: name, days: lists[name] })));
	},
	validate: (obj) => {
		const p = WS.dayListProblems(obj);
		const refs = WS.active() ? WS.dayListRefs() : [];
		const names = Object.keys(WS.dayLists(obj));
		refs.forEach((r) => {
			if (names.indexOf(r.value) < 0) p.push(`${r.path}, ${r.where}: “${r.value}” is not one of these lists.`);
		});
		return p;
	},
};

export { spec };
