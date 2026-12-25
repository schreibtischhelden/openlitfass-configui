/* openLitfass config: the page of holidays.json: what the form built from the
   schema cannot know about day lists. */
import { el } from '../../elements.js';
import { schemaPage } from '../../form/page.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import * as WS from '../../workspace.js';
import { daysInYear, daysText, listsOf, listsWith, renameInLists } from './days.js';
import { holidaysRules } from './rules.js';

const YEAR = new Date().getFullYear();

/* the form, for what a row cannot say by itself */
let form;
const rows = () => form.at('').get();

function daysPreview(entries) {
	const days = daysInYear(entries, listsOf(rows()), YEAR);
	if (!days.length) return el('span', { class: 'cfg-muted', text: '–' });
	const text = daysText(days);
	return el('span', { title: text.all.join('\n'), text: text.shown });
}

/* a closed row shows the name and the first value: the days of this year */
/** @type {NonNullable<import('../../form/form.js').ListHooks['columns']>} */
const COLUMNS = [
	{ label: 'Name', render: ({ key }) => el('code', { text: key }) },
	{ label: `In ${YEAR}`, render: ({ value }) => daysPreview([value].flat()) },
	{ label: 'Days', render: ({ value }) => [value].flat().join(', ') },
];
/** @type {(typeof COLUMNS)[number]} */
const USED_IN = { label: 'Used in', render: ({ key }) => usedIn(WS.dayListRefs(), key) };

/* the new name goes to the other lists of this file and to the files of the
   loaded instance */
function renamed(from, to) {
	renameInLists(rows(), from, to);
	return renameElsewhere('day list', from, to, WS.dayListRefs(), WS.renameDayList);
}

/** @param {import('../../schema/values.js').Row} row */
function noteOnRemoval({ key }) {
	const users = listsWith(rows(), key);
	return [
		users.length ? `It is part of ${users.join(', ')}.` : '',
		removeNote(
			WS.dayListRefs(),
			key,
			'An unknown name makes the whole inbox fail; in places.json it keeps the site from being built.',
		),
	]
		.filter(Boolean)
		.join('\n');
}

const spec = schemaPage({
	kind: 'holidays',
	rules: holidaysRules,
	lists: {
		'': {
			get columns() {
				return WS.active() ? [...COLUMNS, USED_IN] : COLUMNS;
			},
			renamed,
			removeNote: noteOnRemoval,
		},
	},
	ready(ctx) {
		form = ctx.form;
	},
});

/* the lists the loaded instance names and this file does not have */
function missingLists(file) {
	if (!WS.active()) return [];
	return WS.dayListRefs()
		.filter(({ value }) => !Object.hasOwn(file, value))
		.map(({ path, where, value }) => `${path}, ${where}: “${value}” is not one of these lists.`);
}

const formProblems = spec.validate;
spec.validate = (obj, ctx) => [...formProblems(obj, ctx), ...missingLists(obj)];

export { spec };
