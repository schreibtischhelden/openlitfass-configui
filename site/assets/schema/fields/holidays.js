/* The hand-written part of the schema of holidays.json. The format is described
   in docs/schema.md. */

/** @type {import('../resolve.js').Additions} */
export const holidays = {
	migrated: true,
	file: 'holidays.json',
	sections: [{ id: 'lists', open: true }],
	root: {
		control: 'map',
		section: 'lists',
		key: { control: 'text' },
		value: { control: 'lines', commas: true, required: true },
	},
};
