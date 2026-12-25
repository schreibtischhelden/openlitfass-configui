/* openLitfass config: the page of holidays.json. */
import { parseDay } from '../../corecheck.js';
import { el } from '../../elements.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import * as WS from '../../workspace.js';
import { daysInYear, daysText, itemsOf, listsOf, listsWith, renameInLists } from './days.js';
import { DAY_LIST } from './fields.js';

function daysPreview(entries, lists, year) {
	const days = daysInYear(entries, lists, year);
	if (!days.length) return el('span', { class: 'cfg-muted', text: '–' });
	const text = daysText(days);
	return el('span', { title: text.all.join('\n'), text: text.shown });
}

function columns(ctx) {
	const year = new Date().getFullYear();
	const list = [
		{ label: 'Name', render: (item) => el('code', { text: item.name }) },
		{ label: 'Days', render: (item) => (item.days || []).join(', ') },
		{ label: `In ${year}`, render: (item) => daysPreview(item.days || [], listsOf(ctx.list.items()), year) },
	];
	if (WS.active()) list.push({ label: 'Used in', render: (item) => usedIn(WS.dayListRefs(), item.name) });
	return list;
}

/* what the form refuses in a list, '' if nothing */
function listProblem(item) {
	if (parseDay(item.name)) return `The name “${item.name}” looks like a day; pick another name.`;
	if ((item.days || []).some((d) => d.trim() === item.name)) return 'A list cannot contain itself.';
	return '';
}

function listRemoveNote(ctx, item) {
	const users = listsWith(ctx.list.items(), item.name);
	const notes = [];
	if (users.length) notes.push(`It is part of ${users.join(', ')}.`);
	notes.push(removeNote(WS.dayListRefs(), item.name, 'An unknown name makes the whole inbox fail.'));
	return notes.filter(Boolean).join('\n');
}

const spec = {
	file: 'holidays.json',
	keys: (obj) => Object.keys(WS.dayLists(obj)),
	init: (ctx) => {
		ctx.list = listEditor(ctx, {
			anchor: 'list_name',
			descs: DAY_LIST,
			key: 'name',
			empty: 'No day lists yet. Add the first one above.',
			columns: columns(ctx),
			check: listProblem,
			onRename: (from, to, items) => {
				renameInLists(items, from, to);
				return renameElsewhere('day list', from, to, WS.dayListRefs(), WS.renameDayList);
			},
			removeNote: (item) => listRemoveNote(ctx, item),
		});
	},
	build: (ctx) => listsOf(ctx.list.items()),
	load: (ctx, obj) => ctx.list.set(itemsOf(WS.dayLists(obj))),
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
