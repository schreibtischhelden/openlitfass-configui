/* openLitfass config: the page of categories.json: what the form built from
   the schema cannot know about categories. */
import { schemaPage } from '../../form/page.js';
import { iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import * as WS from '../../workspace.js';
import { categoriesRules, membersOf } from './rules.js';

const COLUMNS = [
	{ label: 'Icon', render: ({ value }) => iconPreview(value.icon) },
	{ label: 'Name', render: ({ value }) => value.name },
	{ label: 'Group', render: ({ value }) => value.group || '' },
	{ label: 'Family-friendly', render: ({ value }) => (value.familyFriendly ? 'yes' : '') },
];
const USED_IN = { label: 'Used in', render: ({ value }) => usedIn(WS.categoryRefs(), value.name) };

const entriesOf = (form) =>
	form
		.at('categories')
		.get()
		.map(({ value }) => value);

/* the new name goes to the groups and the fallback of this file, and to the
   other files of the loaded instance */
function renamed(from, to, form) {
	for (const category of entriesOf(form)) {
		if (category.group === from) category.group = to;
	}
	const fallback = form.at('fallback');
	if (fallback.get() === from) fallback.set(to);
	return renameElsewhere('category', from, to, WS.categoryRefs(), WS.renameCategory);
}

function noteOnRemoval({ value }, form) {
	const groups = membersOf(entriesOf(form), value.name);
	return [
		groups.length ? `It is the group of ${groups.join(', ')}.` : '',
		removeNote(WS.categoryRefs(), value.name, 'Events with this category then get the fallback icon.'),
	]
		.filter(Boolean)
		.join('\n');
}

const spec = schemaPage({
	kind: 'categories',
	rules: categoriesRules,
	suggestions: { categories: (file) => file.categories.map(({ name }) => name).filter(Boolean) },
	lists: {
		categories: {
			get columns() {
				return WS.active() ? [...COLUMNS, USED_IN] : COLUMNS;
			},
			renamed,
			removeNote: noteOnRemoval,
		},
	},
});

export { spec };
