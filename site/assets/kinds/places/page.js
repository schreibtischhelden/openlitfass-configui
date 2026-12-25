/* openLitfass config: the page of places.json. */
import { el } from '../../elements.js';
import { autoFill, datalist, decorate, getValue, readObject, writeObject } from '../../formfields.js';
import { iconField, iconPreview } from '../../iconfield.js';
import { removeNote, renameElsewhere } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import { RE } from '../../patterns.js';
import { slug } from '../../strings.js';
import * as WS from '../../workspace.js';
import { PLACE, PLACE_TYPE, PLACES_TOP } from './fields.js';
import { originProblems } from './rules.js';

const spec = {
	file: 'places.json',
	keys: () => ['types', 'places', 'publicHolidays'],
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	init: (ctx) => {
		decorate(ctx.main, PLACES_TOP);
		ctx.types = listEditor(ctx, {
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
				const places = ctx.places.items();
				let count = 0;
				places.forEach((pl) => {
					if (pl.type === from) {
						pl.type = to;
						count++;
					}
				});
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
		iconField(ctx.main, 'type_icon', 'type_name');
		let auto = null;
		const columns = [
			{ label: 'ID', render: (pl) => el('code', { text: pl.id }) },
			{ label: 'Name', render: (pl) => pl.name },
			{ label: 'Type', render: (pl) => pl.type || '' },
		];
		if (WS.active()) {
			// computed once per table, not once per row
			let refs = null;
			columns.push({
				label: 'Used in',
				render: (pl) => {
					if (!refs) {
						refs = WS.placeRefs();
						setTimeout(() => {
							refs = null;
						});
					}
					const values = [pl.id].concat(pl.refs || []);
					const files = refs
						.filter((r) => values.indexOf(r.value) >= 0)
						.map((r) => r.path)
						.filter((p, i, all) => all.indexOf(p) === i);
					return files.length
						? el('span', { title: files.join('\n'), text: files.length + (files.length === 1 ? ' file' : ' files') })
						: el('span', { class: 'cfg-muted', text: '–' });
				},
			});
		}
		ctx.places = listEditor(ctx, {
			anchor: 'place_name',
			descs: PLACE,
			key: 'id',
			empty: 'No places yet.',
			columns: columns,
			onRename: (from, to) => renameElsewhere('place id', from, to, WS.placeRefs(), WS.renamePlace),
			removeNote: (pl) => removeNote(WS.placeRefs(), pl.id, 'Events linked to it lose the link to the place.'),
			check: (pl) => {
				const types = ctx.types.items().map((t) => t.name);
				if (types.length && types.indexOf(pl.type) < 0) return `The type “${pl.type}” is not one of the place types.`;
				if ((pl.refs || []).indexOf(pl.id) >= 0) return 'A ref must not equal the ID.';
				return originProblems(pl)[0] || '';
			},
			onReset: () => {
				if (auto) auto.reset();
			},
			onEdit: () => {
				if (auto) auto.keep();
			},
		});
		auto = autoFill(ctx.main, 'place_name', 'id', () => slug(getValue(ctx.main, 'place_name')));
	},
	build: (ctx) =>
		Object.assign({ types: ctx.types.items(), places: ctx.places.items() }, readObject(ctx.main, PLACES_TOP)),
	load: (ctx, obj) => {
		writeObject(ctx.main, PLACES_TOP, obj);
		ctx.types.set(obj.types);
		ctx.places.set(obj.places);
	},
	validate: (obj) => {
		const p = [];
		const types = obj.types.map((t) => t.name);
		if (!obj.types.length) p.push('Add at least one place type.');
		obj.types.forEach((t) => {
			if (!t.icon?.length) p.push(`Type “${t.name}” has no icon.`);
		});
		const seen = {};
		obj.places.forEach((pl) => {
			if (!RE.id.test(pl.id || ''))
				p.push(`Place “${pl.name || pl.id}”: the ID may only contain lower-case letters, digits and hyphens.`);
			if (types.indexOf(pl.type) < 0)
				p.push(`Place “${pl.id}”: the type “${pl.type || ''}” is not one of the place types.`);
			[pl.id].concat(pl.refs || []).forEach((ref) => {
				if (!ref) return;
				if (seen[ref] && seen[ref] !== pl.id)
					p.push(`“${ref}” is used by “${seen[ref]}” and “${pl.id}”; IDs and refs must be unique.`);
				seen[ref] = pl.id;
			});
			if ((pl.lat === undefined) !== (pl.lon === undefined))
				p.push(`Place “${pl.id}”: give both latitude and longitude, or neither.`);
			if (/\bPH\b/i.test(pl.hours || '') && !obj.publicHolidays)
				p.push(`Place “${pl.id}”: the hours use PH, so name the day list of the public holidays below.`);
			originProblems(pl).forEach((msg) => p.push(`Place “${pl.id}”: ${msg}`));
		});
		return p;
	},
};

export { spec };
