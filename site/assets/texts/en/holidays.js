/* English texts of the form for holidays.json, keyed by JSON path; see
   docs/schema.md. */

/** @type {import('../t.js').Texts} */
export const holidays = {
	'holidays.section.lists.title': 'Day lists',
	'holidays.section.lists.empty': 'Named days for single events',

	'holidays.label': 'Day lists',
	'holidays.add': 'Add list',
	'holidays.empty': 'No day lists yet. Add the first one above.',

	'holidays.key.label': 'List name',
	'holidays.key.hint':
		'Used in “Additional dates” and “Except” of inbox events. Must not look like a day (easter, 12-25).',
	'holidays.key.example': 'feiertage',
	'holidays.*.label': 'Days',
	'holidays.*.hint':
		'Comma-separated: YYYY-MM-DD (once), MM-DD (every year), *-DD (every month), easter±N (days from Easter Sunday) or the name of another list.',
	'holidays.*.example': '01-01, 05-01, 12-25, easter+1, ostern',
};
