/* openLitfass config: the page of places.json. */
import { el } from '../../elements.js';
import { autoFill, datalist, decorate, getValue, readObject, writeObject } from '../../formfields.js';
import { iconField, iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere, usedIn } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import { slug } from '../../strings.js';
import * as WS from '../../workspace.js';
import { PLACE, PLACE_TYPE, PLACES_TOP } from './fields.js';
import { placeEntryProblem, placesProblems, retype } from './rules.js';

function typeEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'type_name',
		descs: PLACE_TYPE,
		key: 'name',
		empty: 'No place types yet.',
		columns: [
			{ label: 'Icon', render: (t) => iconPreview(t.icon) },
			{ label: 'Name', render: (t) => t.name },
		],
		onChange: (items) =>
			datalist(
				'cfg-place-types',
				items.map((t) => t.name),
			),
		onRename: (from, to) => {
			const count = retype(ctx.places.items(), from, to);
			if (count) ctx.places.render();
			return count ? `The type of ${count}${count === 1 ? ' place' : ' places'} was changed as well.` : '';
		},
		removeNote: (t) => {
			const count = ctx.places.items().filter((pl) => pl.type === t.name).length;
			return count
				? `${count + (count === 1 ? ' place has' : ' places have')} this type; give them another one afterwards.`
				: '';
		},
	});
}

/* the files of the loaded instance that use a place by its id or a ref */
function usedInColumn() {
	// computed once per table, not once per row
	let refs = null;
	return {
		label: 'Used in',
		render: (pl) => {
			if (!refs) {
				refs = WS.placeRefs();
				setTimeout(() => {
					refs = null;
				});
			}
			return usedIn(refs, [pl.id].concat(pl.refs || []));
		},
	};
}

function placeEditor(ctx) {
	let auto = null;
	const columns = [
		{ label: 'ID', render: (pl) => el('code', { text: pl.id }) },
		{ label: 'Name', render: (pl) => pl.name },
		{ label: 'Type', render: (pl) => pl.type || '' },
	];
	if (WS.active()) columns.push(usedInColumn());
	const places = listEditor(ctx, {
		anchor: 'place_name',
		descs: PLACE,
		key: 'id',
		empty: 'No places yet.',
		columns: columns,
		onRename: (from, to) => renameElsewhere('place id', from, to, WS.placeRefs(), WS.renamePlace),
		removeNote: (pl) => removeNote(WS.placeRefs(), pl.id, 'Events linked to it lose the link to the place.'),
		check: (pl) =>
			placeEntryProblem(
				pl,
				ctx.types.items().map((t) => t.name),
			),
		onReset: () => {
			if (auto) auto.reset();
		},
		onEdit: () => {
			if (auto) auto.keep();
		},
	});
	auto = autoFill(ctx.main, 'place_name', 'id', () => slug(getValue(ctx.main, 'place_name')));
	return places;
}

const spec = {
	file: 'places.json',
	keys: () => ['types', 'places', 'publicHolidays'],
	init: (ctx) => {
		decorate(ctx.main, PLACES_TOP);
		ctx.types = typeEditor(ctx);
		iconField(ctx.main, 'type_icon', 'type_name');
		ctx.places = placeEditor(ctx);
	},
	build: (ctx) =>
		Object.assign({ types: ctx.types.items(), places: ctx.places.items() }, readObject(ctx.main, PLACES_TOP)),
	load: (ctx, obj) => {
		writeObject(ctx.main, PLACES_TOP, obj);
		ctx.types.set(obj.types);
		ctx.places.set(obj.places);
	},
	validate: (obj) => placesProblems(obj),
};

export { spec };
