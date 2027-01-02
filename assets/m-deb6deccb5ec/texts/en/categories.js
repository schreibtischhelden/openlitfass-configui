/* English texts of the form for categories.json, keyed by JSON path; see
   docs/schema.md. */

/** @type {import('../t.js').Texts} */
export const categories = {
	'categories.section.categories.title': 'Categories',
	'categories.section.categories.intro': 'Their order here is the order in the filter panel.',
	'categories.section.categories.docs': 'Categories in the docs',
	'categories.section.categories.docsPage': 'categories',
	'categories.section.categories.empty': 'The categories of the filter panel',
	'categories.section.fallback.title': 'Fallback',
	'categories.section.fallback.intro': 'Every event needs a main category.',
	'categories.section.fallback.docs': 'The fallback in categories.json',
	'categories.section.fallback.docsPage': 'categories#categoriesjson',
	'categories.section.fallback.empty': 'For events without a category',

	'categories.categories.label': 'Categories',
	'categories.categories.add': 'Add category',
	'categories.categories.empty': 'No categories yet. Add the first one below.',
	'categories.categories.error.required': 'Add at least one category.',

	'categories.categories.*.name.label': 'Category name',
	'categories.categories.*.name.hint': 'As it appears in events and in the filter.',
	'categories.categories.*.name.example': 'Kultur',
	'categories.categories.*.icon.label': 'Icon',
	'categories.categories.*.icon.hint': 'SVG path data, one path per line in a 24 × 24 box, or a whole <svg>.',
	'categories.categories.*.icon.example': 'M12 21a9 9 0 0 1 0 -18…',
	'categories.categories.*.icon.error.required': 'Pick an “Icon” or paste its path data.',
	'categories.categories.*.group.label': 'Group',
	'categories.categories.*.group.hint': 'Optional: another category this one belongs to (one level deep).',
	'categories.categories.*.familyFriendly.label': 'Family-friendly',
	'categories.categories.*.familyFriendly.hint': 'Every event that has this category is marked as family-friendly.',

	'categories.fallback.label': 'Fallback category',
	'categories.fallback.hint': 'One of the categories above, for events without a category.',
	'categories.fallback.example': 'Unkategorisiert',
	'categories.fallback.error.required': 'Enter the “Fallback category”, for example Unkategorisiert.',
};
