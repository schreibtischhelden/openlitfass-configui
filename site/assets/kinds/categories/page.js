/* openLitfass config: the page of categories.json. */
import { datalist, decorate, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { iconField, iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import * as WS from '../../workspace.js';
import { CATEGORIES_TOP, CATEGORY } from './fields.js';
import { categoriesProblems, membersOf } from './rules.js';

const spec = {
	file: 'categories.json',
	keys: () => ['fallback', 'categories'],
	init: (ctx) => {
		decorate(ctx.main, CATEGORIES_TOP);
		const columns = [
			{ label: 'Icon', render: (c) => iconPreview(c.icon) },
			{ label: 'Name', render: (c) => c.name },
			{ label: 'Group', render: (c) => c.group || '' },
			{ label: 'Family-friendly', render: (c) => (c.familyFriendly ? 'yes' : '') },
		];
		if (WS.active()) columns.push({ label: 'Used in', render: (c) => usedIn(WS.categoryRefs(), c.name) });
		ctx.list = listEditor(ctx, {
			anchor: 'category_name',
			descs: CATEGORY,
			key: 'name',
			empty: 'No categories yet. Add the first one above.',
			columns: columns,
			check: (c) => (c.group && c.group === c.name ? 'A category cannot be its own group.' : ''),
			onChange: (items) =>
				datalist(
					'cfg-categories',
					items.map((c) => c.name),
				),
			onRename: (from, to, items) => {
				items.forEach((c) => {
					if (c.group === from) c.group = to;
				});
				if (getValue(ctx.main, 'fallback_category') === from) setValue(ctx.main, 'fallback_category', to);
				return renameElsewhere('category', from, to, WS.categoryRefs(), WS.renameCategory);
			},
			removeNote: (c) => {
				const groups = membersOf(ctx.list.items(), c.name);
				const notes = [];
				if (groups.length) notes.push(`It is the group of ${groups.join(', ')}.`);
				notes.push(removeNote(WS.categoryRefs(), c.name, 'Events with this category then get the fallback icon.'));
				return notes.filter(Boolean).join('\n');
			},
		});
		iconField(ctx.main, 'icon', 'category_name');
	},
	build: (ctx) => {
		const obj = readObject(ctx.main, CATEGORIES_TOP);
		obj.categories = ctx.list.items();
		if (!('fallback' in obj)) obj.fallback = '';
		return { fallback: obj.fallback, categories: obj.categories };
	},
	load: (ctx, obj) => {
		writeObject(ctx.main, CATEGORIES_TOP, obj);
		ctx.list.set(obj.categories);
	},
	validate: (obj) => categoriesProblems(obj),
};

export { spec };
