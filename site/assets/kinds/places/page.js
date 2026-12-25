/* openLitfass config: the page of places.json: what the form built from the
   schema cannot know about places. */
import { el } from '../../elements.js';
import { schemaPage } from '../../form/page.js';
import { autoFill, field, getValue } from '../../formfields.js';
import { iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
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

/* the files of the loaded instance that use a place by its id or a ref */
function usedInColumn() {
	// computed once per table, not once per row
	let refs = null;
	return {
		label: 'Used in',
		render({ value }) {
			if (!refs) {
				refs = WS.placeRefs();
				setTimeout(() => {
					refs = null;
				});
			}
			return usedIn(refs, [value.id, ...(value.refs || [])]);
		},
	};
}

const COLUMNS = [
	{ label: 'ID', render: ({ value }) => el('code', { text: value.id }) },
	{ label: 'Name', render: ({ value }) => value.name },
	{ label: 'Type', render: ({ value }) => value.type || '' },
];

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
				return WS.active() ? [...COLUMNS, usedInColumn()] : COLUMNS;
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
