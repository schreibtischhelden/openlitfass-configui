/* openLitfass config: the page of categories.json. */
import { datalist, decorate, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { iconField, iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import * as WS from '../../workspace.js';
import { CATEGORIES_TOP, CATEGORY } from './fields.js';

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
				const groups = ctx.list
					.items()
					.filter((other) => other.group === c.name)
					.map((other) => other.name);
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
	validate: (obj) => {
		const p = [];
		const names = obj.categories.map((c) => c.name);
		if (!obj.categories.length) p.push('Add at least one category.');
		if (!obj.fallback) p.push('The fallback category is required.');
		else if (names.indexOf(obj.fallback) < 0) p.push(`The fallback “${obj.fallback}” is not one of the categories.`);
		obj.categories.forEach((c) => {
			if (!c.icon?.length) p.push(`“${c.name}” has no icon.`);
			if (!c.group) return;
			const group = obj.categories.find((g) => g.name === c.group);
			if (!group) p.push(`“${c.name}”: the group “${c.group}” is not a category.`);
			else if (group.group)
				p.push(`“${c.name}”: the group “${c.group}” is itself in a group; groups are one level deep.`);
		});
		return p;
	},
};

export { spec };
