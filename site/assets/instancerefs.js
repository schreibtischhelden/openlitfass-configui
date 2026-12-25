/* openLitfass config: the categories, places and day lists an instance
   has, from the loaded instance or from the drafts of their pages, and the
   files that refer to them. */
import { draftOf } from './drafts.js';
import { el } from './elements.js';
import { datalist } from './formfields.js';
import * as WS from './workspace.js';

function knownCategories() {
	const fromWs = WS.categoryNames();
	if (fromWs) return { names: fromWs, from: 'categories.json of the loaded instance' };
	const draft = draftOf('categories');
	if (draft && Array.isArray(draft.categories) && draft.categories.length) {
		return { names: draft.categories.map((c) => c.name).filter(Boolean), from: 'your categories.json draft' };
	}
	return null;
}

function knownPlaces() {
	const fromWs = WS.placeKeys();
	if (fromWs) return { names: fromWs, from: 'places.json of the loaded instance' };
	const draft = draftOf('places');
	if (draft && Array.isArray(draft.places) && draft.places.length) {
		const keys = [];
		draft.places.forEach((pl) => {
			if (pl.id) keys.push(pl.id);
			(pl.refs || []).forEach((r) => keys.push(r));
		});
		return { names: keys, from: 'your places.json draft' };
	}
	return null;
}

/* datalists for the category and place fields of sources and inbox events */
function instanceDatalists() {
	const cats = knownCategories();
	const places = knownPlaces();
	datalist('cfg-instance-categories', cats ? cats.names : []);
	datalist('cfg-instance-places', places ? places.names : []);
}

/* refs: [{ where, value }] -> problems against the known categories/places */
function refProblems(catRefs, placeRefs) {
	const p = [];
	const cats = knownCategories();
	if (cats) {
		catRefs.forEach((r) => {
			if (r.value && cats.names.indexOf(r.value) < 0)
				p.push(`${r.where}: “${r.value}” is not a category in ${cats.from}; such events get the fallback icon.`);
		});
	} else if (catRefs.length) {
		p.push('The categories cannot be checked: load your instance on the start page, or fill in categories.json first.');
	}
	const places = knownPlaces();
	if (places) {
		placeRefs.forEach((r) => {
			if (r.value && places.names.indexOf(r.value) < 0)
				p.push(`${r.where}: “${r.value}” is not an id or ref in ${places.from}.`);
		});
	}
	return p;
}

function filesUsing(refs, value) {
	return refs
		.filter((r) => r.value === value)
		.map((r) => r.path)
		.filter((p, i, all) => all.indexOf(p) === i);
}

/* table cell: the files of the loaded instance that use value */
function usedIn(refs, value) {
	const files = filesUsing(refs, value);
	if (!files.length) return el('span', { class: 'cfg-muted', text: '–' });
	return el('span', { title: files.join('\n'), text: files.length + (files.length === 1 ? ' file' : ' files') });
}

/* after renaming a category or place id: offers to rename it in the
   other files of the loaded instance; returns a note for the user */
function renameElsewhere(what, from, to, refs, rename) {
	if (!WS.active()) {
		return (
			'If sources or inbox events use the ' +
			what +
			' “' +
			from +
			'”, change them to “' +
			to +
			'” as well, or load your instance on the start page to have it done for you.'
		);
	}
	const files = filesUsing(refs, from);
	if (!files.length) return '';
	if (
		!window.confirm(
			'The ' +
				what +
				' “' +
				from +
				'” is used in ' +
				files.length +
				(files.length === 1 ? ' file' : ' files') +
				' of the loaded instance:\n\n' +
				files.join('\n') +
				'\n\nRename it to “' +
				to +
				'” there as well?',
		)
	) {
		return `Still “${from}” in: ${files.join(', ')}.`;
	}
	const changed = rename(from, to);
	return `Renamed in ${changed.length}${changed.length === 1 ? ' file' : ' files'}: ${changed.join(', ')}.`;
}

function removeNote(refs, value, consequence) {
	if (!WS.active()) return `Sources and inbox events that use “${value}” need to be changed as well. ${consequence}`;
	const files = filesUsing(refs, value);
	return files.length ? `It is used in: ${files.join(', ')}. ${consequence}` : '';
}

/* the instance's day lists, from the loaded instance or the holidays draft */
function knownDayLists() {
	if (WS.active())
		return {
			names: WS.dayListNames() || [],
			from: WS.has('holidays.json')
				? 'holidays.json of the loaded instance'
				: 'the loaded instance (it has no holidays.json)',
		};
	const draft = draftOf('holidays');
	if (draft && Object.keys(WS.dayLists(draft)).length)
		return { names: Object.keys(WS.dayLists(draft)), from: 'your holidays.json draft' };
	return null;
}

export {
	instanceDatalists,
	knownCategories,
	knownDayLists,
	knownPlaces,
	refProblems,
	removeNote,
	renameElsewhere,
	usedIn,
};
