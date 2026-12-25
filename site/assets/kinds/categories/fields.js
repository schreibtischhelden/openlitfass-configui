/* openLitfass config: categories.json: the fields the forms have, by JSON
   key. No DOM. */

const CATEGORY = [
	{ name: 'category_name', key: 'name', placeholder: 'Kultur', hint: 'As it appears in events and in the filter.' },
	{
		name: 'icon',
		key: 'icon',
		type: 'icon',
		placeholder: '<svg …>…</svg>  or  M12 21a9 9 0 0 1 0 -18…',
		hint: 'SVG path data, one path per line, drawn in a 24 × 24 box. Or paste a whole <svg>.',
	},
	{
		name: 'group',
		key: 'group',
		datalist: 'cfg-categories',
		hint: 'Optional: another category this one belongs to (one level deep).',
	},
	{
		name: 'family-friendly',
		key: 'familyFriendly',
		type: 'bool',
		hint: 'Every event that has this category is marked as family-friendly.',
	},
];
const CATEGORIES_TOP = [
	{
		name: 'fallback_category',
		key: 'fallback',
		datalist: 'cfg-categories',
		placeholder: 'Unkategorisiert',
		hint: 'For events without a category. Must be one of the categories above.',
	},
];

/* the groups of fields of this kind of file, for assets/kinds/forms.js */
const forms = [
	{ page: 'categories', descs: CATEGORIES_TOP },
	{ page: 'categories', prefix: 'categories.*.', descs: CATEGORY },
];

export { CATEGORIES_TOP, CATEGORY, forms };
