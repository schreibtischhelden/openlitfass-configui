/* openLitfass config: the page of inbox/<name>.json. */
import { autoFill, decorate, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { instanceDatalists, knownDayLists, refProblems } from '../../instancerefs.js';
import { fileStem, slug } from '../../strings.js';
import { INBOX, INBOX_ORDER } from './fields.js';
import { inboxProblems, inboxRefs, paidPrice, priceChoice } from './rules.js';

const stem = (ctx) => fileStem(getValue(ctx.main, 'file_name'));

/* the price of the event from the price choice and the amount fields */
function readPrice(ctx) {
	const choice = getValue(ctx.main, 'price');
	if (choice === 'unknown') return { free: false };
	if (choice !== 'paid') return undefined;
	return paidPrice({
		amount: getValue(ctx.main, 'amount_in_euros'),
		advance: getValue(ctx.main, 'advance_in_euros'),
		door: getValue(ctx.main, 'door_in_euros'),
	});
}

function writePrice(ctx, price) {
	const choice = priceChoice(price);
	setValue(ctx.main, 'price', choice);
	if (choice !== 'paid') return;
	['amount', 'advance', 'door'].forEach((k) => {
		if (typeof price[k] === 'number') setValue(ctx.main, `${k}_in_euros`, price[k]);
	});
}

const spec = {
	folder: 'inbox/',
	file: (_obj, ctx) => `${stem(ctx) || 'event'}.json`,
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
		const price = readPrice(ctx);
		if (price) obj.price = price;
		const ordered = {};
		INBOX_ORDER.forEach((key) => {
			if (key in obj) ordered[key] = obj[key];
		});
		return ordered;
	},
	load: (ctx, obj) => {
		writeObject(ctx.main, INBOX, obj);
		writePrice(ctx, obj.price);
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
	validate: (obj, ctx) => {
		const form = {
			stem: stem(ctx),
			price: getValue(ctx.main, 'price'),
			amount: getValue(ctx.main, 'amount_in_euros'),
		};
		const refs = inboxRefs(obj);
		return inboxProblems(obj, form, knownDayLists()).concat(refProblems(refs.catRefs, refs.placeRefs));
	},
};

export { spec };
