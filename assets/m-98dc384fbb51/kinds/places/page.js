/* openLitfass config: the page of places.json: what the form built from the
   schema cannot know about places. */
import { schemaPage } from '../../form/page.js';
import { autoFill, field, getValue } from '../../formfields.js';
import { iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usageColumn } from '../../instancerefs.js';
import { slug } from '../../strings.js';
import * as WS from '../../workspace.js';
import { placesRules, retype } from './rules.js';

const NAME = 'places.*.name';
const ID = 'places.*.id';
const TYPE = 'places.*.type';

const placesOf = (form) => (form.at('places').get() || []).map(({ value }) => value);
const countOf = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/* the new name of a type goes to its places, also to the one being edited */
function typeRenamed(from, to, form) {
	const count = retype(placesOf(form), from, to);
	const input = field(form.element, TYPE);
	if (input.value === from) input.value = to;
	if (!count) return '';
	form.at('places').render();
	return `The type of ${countOf(count, 'place', 'places')} was changed as well.`;
}

function noteOnType({ value }, form) {
	const count = placesOf(form).filter(({ type }) => type === value.name).length;
	return count ? `${countOf(count, 'place has', 'places have')} this type; give them another one afterwards.` : '';
}

// a row starts with the ID, its unique field
const COLUMNS = [
	{ label: 'Name', render: ({ value }) => value.name },
	{ label: 'Type', render: ({ value }) => value.type || '' },
];
// a place is used by its id or one of its refs; the refs also match what a
// source reads at run time
const USED_IN = usageColumn(
	() => WS.placeRefs(),
	({ value }) => [value.id, ...(value.refs || [])],
	({ value }) => !!value.refs?.length,
);

/* fills the ID from the name; the one of the page that is open */
let autoId = null;

const spec = schemaPage({
	kind: 'places',
	rules: (file) => placesRules(file),
	suggestions: { placeTypes: ({ types }) => (types || []).map(({ name }) => name).filter(Boolean) },
	lists: {
		types: {
			columns: [
				{ label: 'Icon', render: ({ value }) => iconPreview(value.icon) },
				{ label: 'Name', render: ({ value }) => value.name },
			],
			renamed: typeRenamed,
			removeNote: noteOnType,
		},
		places: {
			get columns() {
				return WS.active() ? [...COLUMNS, USED_IN] : COLUMNS;
			},
			renamed: (from, to) => renameElsewhere('place id', from, to, WS.placeRefs(), WS.renamePlace),
			removeNote: ({ value }) =>
				removeNote(WS.placeRefs(), value.id, 'Events linked to it lose the link to the place.'),
			opened: () => autoId?.keep(),
			closed: () => autoId?.reset(),
		},
	},
	ready({ form }) {
		autoId = autoFill(form.element, NAME, ID, () => slug(getValue(form.element, NAME)));
	},
});

export { spec };
