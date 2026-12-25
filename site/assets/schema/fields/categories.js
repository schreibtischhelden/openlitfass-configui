/* The hand-written part of the schema of categories.json. The format is described
   in docs/schema.md. */

/** @type {import('../resolve.js').Additions} */
export const categories = {
	migrated: true,
	file: 'categories.json',
	keyOrder: ['fallback', 'categories'],
	sections: [
		{ id: 'categories', open: true },
		{ id: 'fallback', open: true },
	],
	fields: {
		categories: {
			section: 'categories',
			control: 'list',
			required: true,
			item: {
				fields: {
					name: { control: 'text', required: true, unique: true },
					icon: { control: 'icon', required: true },
					group: { control: 'text', suggest: 'categories' },
					familyFriendly: { control: 'checkbox' },
				},
			},
		},
		fallback: { section: 'fallback', control: 'text', required: true, suggest: 'categories' },
	},
};
