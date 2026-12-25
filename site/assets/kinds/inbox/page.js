/* openLitfass config: the page of inbox/<name>.json. */
import { autoFill, decorate, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { instanceDatalists, knownDayLists, refProblems } from '../../instancerefs.js';
import { RE } from '../../patterns.js';
import { fileStem, slug } from '../../strings.js';
import * as WS from '../../workspace.js';
import { DAY_LIST_NAME, INBOX, INBOX_ORDER } from './fields.js';
import { coordinateProblems } from './rules.js';

/* "paid" in the inbox form: advance and door prices win over the amount, as in the core (model.Price) */
function inboxPaidPrice(ctx) {
	const num = (name) => {
		const v = getValue(ctx.main, name);
		return v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
	};
	const price = { free: false };
	const advance = num('advance_in_euros');
	const door = num('door_in_euros');
	if (advance !== undefined) price.advance = advance;
	if (door !== undefined) price.door = door;
	if (advance === undefined && door === undefined) {
		const amount = num('amount_in_euros');
		if (amount !== undefined) price.amount = amount;
	}
	return price;
}

const spec = {
	folder: 'inbox/',
	file: (_obj, ctx) => `${fileStem(getValue(ctx.main, 'file_name')) || 'event'}.json`,
	keys: () => INBOX_ORDER,
	init: (ctx) => {
		decorate(ctx.main, INBOX);
		instanceDatalists();
		ctx.auto = autoFill(ctx.main, 'title', 'file_name', () => {
			const date = getValue(ctx.main, 'date');
			return slug((date ? `${date} ` : '') + getValue(ctx.main, 'title'));
		});
	},
	build: (ctx) => {
		const obj = readObject(ctx.main, INBOX);
		const price = getValue(ctx.main, 'price');
		if (price === 'paid') obj.price = inboxPaidPrice(ctx);
		else if (price === 'unknown') obj.price = { free: false };
		const ordered = {};
		INBOX_ORDER.forEach((key) => {
			if (key in obj) ordered[key] = obj[key];
		});
		return ordered;
	},
	load: (ctx, obj) => {
		writeObject(ctx.main, INBOX, obj);
		const price = obj.price;
		if (price?.free !== false) setValue(ctx.main, 'price', 'free');
		else if (['amount', 'advance', 'door'].some((k) => typeof price[k] === 'number')) {
			setValue(ctx.main, 'price', 'paid');
			['amount', 'advance', 'door'].forEach((k) => {
				if (typeof price[k] === 'number') setValue(ctx.main, `${k}_in_euros`, price[k]);
			});
		} else setValue(ctx.main, 'price', 'unknown');
	},
	meta: (ctx) => ({ file: getValue(ctx.main, 'file_name') }),
	restore: (ctx, meta) => {
		if (meta.file) {
			setValue(ctx.main, 'file_name', meta.file);
			if (ctx.auto) ctx.auto.keep();
		}
	},
	imported: (ctx, name) => {
		setValue(ctx.main, 'file_name', fileStem(name));
		if (ctx.auto) ctx.auto.keep();
	},
	cleared: (ctx) => {
		if (ctx.auto) ctx.auto.reset();
	},
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	validate: (obj, ctx) => {
		const p = [];
		const r = obj.repeat;
		const stem = fileStem(getValue(ctx.main, 'file_name'));
		if (!stem) p.push('Give the file a name.');
		else if (!/^[A-Za-z0-9_.-]+$/.test(stem))
			p.push('The file name should only contain letters, digits, “-”, “_” and “.”.');
		if (/\.example$/i.test(stem)) p.push('Files ending in .example.json are not read.');
		if (!obj.title) p.push('The title is required.');
		if (!r && !obj.date) p.push('Give a date, or fill in “Recurring event”.');
		if (obj.date && !RE.date.test(obj.date)) p.push('The date must be YYYY-MM-DD.');
		['startTime', 'endTime'].forEach((key) => {
			if (obj[key] && !RE.time.test(obj[key])) p.push(`${key} must be HH:MM.`);
		});
		if (obj.endTime && !obj.startTime) p.push('An end time needs a start time.');
		p.push(...coordinateProblems(obj.location));
		if (obj.price && obj.price.free === false && getValue(ctx.main, 'price') === 'paid') {
			const pr = obj.price;
			const labelled = pr.advance !== undefined || pr.door !== undefined;
			if (pr.amount === undefined && !labelled)
				p.push('Enter the amount, an advance or a door price, or choose “unknown”.');
			if (labelled && getValue(ctx.main, 'amount_in_euros') !== '')
				p.push('Price: the amount is ignored next to advance or door prices. Clear one of them.');
			if (pr.advance > 0 && pr.door === 0)
				p.push('Price: a door price of 0 next to an advance price counts as “not given”; leave it empty.');
		}
		if (r) {
			if (obj.date) p.push('With “Recurring event” filled in, leave the date empty; it is ignored.');
			if (r.weekdays && !r.from) p.push('Weekdays need From.');
			if (!r.weekdays && !r.dates && (r.from || r.until)) p.push('From and Until only apply to weekdays.');
			if (r.from && !RE.date.test(r.from) && !RE.monthDay.test(r.from)) p.push('From must be YYYY-MM-DD or MM-DD.');
			if (r.until && !RE.date.test(r.until) && !RE.monthDay.test(r.until)) p.push('Until must be YYYY-MM-DD or MM-DD.');
			if (r.from && r.until && RE.monthDay.test(r.from) !== RE.monthDay.test(r.until))
				p.push('From and Until must use the same form (both dates, or both month and day).');
			if (r.from && RE.monthDay.test(r.from) && !r.until) p.push('A season (MM-DD) needs Until.');
			const lists = knownDayLists();
			(r.dates || []).concat(r.except || []).forEach((day) => {
				if (WS.parseDay(day)) return;
				if (!DAY_LIST_NAME.test(day))
					p.push(`“${day}” is not a day (YYYY-MM-DD, MM-DD, *-DD, easter±N or a day list).`);
				else if (lists && lists.names.indexOf(day) < 0)
					p.push(`“${day}” is neither a day nor a list in ${lists.from}; the inbox would fail.`);
			});
			if (!r.weekdays && !r.dates) p.push('A recurring event needs weekdays or additional dates.');
		}
		const catRefs = obj.category ? [{ where: 'Category', value: obj.category }] : [];
		(obj.categories || []).forEach((name) => catRefs.push({ where: 'Further categories', value: name }));
		return p.concat(refProblems(catRefs, obj.place ? [{ where: 'Place', value: obj.place }] : []));
	},
};

export { spec };
