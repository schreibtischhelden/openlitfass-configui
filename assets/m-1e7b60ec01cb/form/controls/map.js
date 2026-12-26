/* An object with free keys, edited one entry at a time: its name and its
   value. */
import { el } from '../../elements.js';
import { intoKey, join } from '../paths.js';
import { problemText } from '../wording.js';
import { entries, entryScope } from './entries.js';

/** @returns {import('../../schema/resolve.js').Field} the description of the names */
const keyField = (field) => ({
	control: 'text',
	path: join(field.path, 'key'),
	type: 's',
	textKeys: ['form.map.name'],
	when: [],
	...field.key,
	required: true,
	unique: true,
});

/* what the columns of the table can show: the name and the value or its keys */
function columnsOf(field, nameField) {
	const keys = Object.entries(field.value.fields || {});
	const values = keys.length
		? keys.map(([key, one]) => ({ field: one, pick: (row) => row.value?.[key] }))
		: [{ field: field.value, pick: (row) => row.value }];
	return [{ field: nameField, pick: (row) => row.key }, ...values];
}

/** @type {import('../form.js').Factory} */
export function map(field, ctx, scope) {
	const nameField = keyField(field);
	const inner = entryScope(() => ({ name: name.get(), ...(field.value.fields ? value.get() : {}) }));
	const name = ctx.make(nameField, inner);
	const value = field.value.fields ? ctx.keys(field.value.fields, [], inner) : ctx.make(field.value, inner);

	const nameProblem = (row, others) => {
		if (!row.key) return problemText(nameField, 'required');
		return others.some(({ key }) => key === row.key) ? problemText(nameField, 'unique', { value: row.key }) : '';
	};
	return entries(field, ctx, scope, {
		element: el('div', { class: 'cfg-fields' }, [name.element, value.element]),
		scope: inner,
		fields: columnsOf(field, nameField),
		read: () => ({ key: name.get() ?? '', value: value.get() }),
		write(row) {
			name.set(row.key);
			value.set(row.value);
		},
		nameOf: (row) => row.key,
		problems(row, others) {
			const text = nameProblem(row, others);
			return text ? [{ rest: '', text, blocks: true, ofName: true }] : [];
		},
		into(rest, rows) {
			const keys = rows.map((row) => row.key);
			const at = intoKey(rest, keys);
			return at && { index: keys.indexOf(at.name), rest: at.rest };
		},
		control: {
			...value,
			show(_saved, drafted) {
				const ofName = drafted.filter((item) => item.ofName);
				const ofValue = drafted.filter((item) => !item.ofName);
				name.show(ofName, ofName);
				value.show(ofValue, ofValue);
			},
		},
	});
}
