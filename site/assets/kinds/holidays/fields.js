/* openLitfass config: holidays.json: the fields the form has, by JSON key.
   No DOM. */

const DAY_LIST = [
	{
		name: 'list_name',
		key: 'name',
		placeholder: 'feiertage',
		hint: 'Used in “Additional dates” and “Except” of inbox events. Must not look like a day (easter, 12-25).',
	},
	{
		name: 'days',
		key: 'days',
		type: 'list',
		placeholder: '01-01, 05-01, 12-25, easter+1, ostern',
		hint: 'Comma-separated: YYYY-MM-DD (once), MM-DD (every year), *-DD (every month), easter±N (days from Easter Sunday) or the name of another list.',
	},
];

/* the groups of fields of this kind of file, for assets/kinds/forms.js */
const forms = [{ page: 'holidays', descs: DAY_LIST, mapKeys: ['name'], rename: { days: '*' } }];

export { DAY_LIST, forms };
