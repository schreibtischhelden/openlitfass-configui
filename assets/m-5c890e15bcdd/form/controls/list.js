/* A list of objects, edited one entry at a time. */
import { isBlank } from '../../schema/values.js';
import { intoIndex } from '../paths.js';
import { entryName, problemText } from '../wording.js';
import { entries, entryScope } from './entries.js';

/* the values that another entry has as well, of the fields that are unique */
function clashes(item, value, others) {
	return Object.entries(item.fields)
		.filter(([key, field]) => field.unique && !isBlank(value[key]) && others.some((o) => o.value[key] === value[key]))
		.map(([key, field]) => ({ rest: key, text: problemText(field, 'unique', { value: value[key] }), blocks: true }));
}

/** @type {import('../form.js').Factory} */
export function list(field, ctx, scope) {
	const { item } = field;
	const inner = entryScope(() => keys.get());
	const keys = ctx.keys(item.fields, item.sections, inner);
	return entries(field, ctx, scope, {
		element: keys.element,
		scope: inner,
		fields: Object.entries(item.fields).map(([key, one]) => ({ field: one, pick: (row) => row.value[key] })),
		read: () => ({ value: keys.get() }),
		write: (row) => keys.set(row.value),
		nameOf: (row) => entryName(item, row.value),
		problems: (row, others) => clashes(item, row.value, others),
		into: intoIndex,
		control: keys,
	});
}
