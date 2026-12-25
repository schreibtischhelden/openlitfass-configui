/* An object with many fixed keys of which a file has a few, each of them an
   object. It is edited like a map: the user picks a key and fills in its
   fields. */
import { el } from '../../elements.js';
import { isBlank } from '../../schema/values.js';
import { intoKey, join } from '../paths.js';
import { hintOf, problemText } from '../wording.js';
import { entries, entryScope } from './entries.js';

const hasInput = (field) => !!field.control && field.input !== false;

/** @returns {import('../../schema/resolve.js').Field} the description of the select with the keys */
const nameFieldOf = (field, choices) => ({
	control: 'select',
	path: join(field.path, 'key'),
	type: 's',
	textKeys: field.textKeys.map((key) => `${key}.key`),
	when: [],
	required: true,
	choices,
});

/* the fields of the keys, built when a key is picked for the first time */
function createParts(field, ctx, scope) {
	const built = new Map();
	const hint = el('p', { class: 'cfg-hint', hidden: '' });
	const box = el('div', {}, [hint]);
	let name = '';
	const at = (key) => {
		if (!Object.hasOwn(field.fields, key)) return null;
		if (!built.has(key)) {
			const keys = ctx.keys(field.fields[key].fields, [], scope);
			built.set(key, keys);
			box.append(keys.element);
		}
		return built.get(key);
	};
	return {
		element: box,
		current: () => at(name),
		pick(key) {
			name = key || '';
			at(name);
			for (const [one, { element }] of built) element.hidden = one !== name;
			hint.textContent = Object.hasOwn(field.fields, name) ? hintOf(field.fields[name]) : '';
			hint.hidden = !hint.textContent;
		},
	};
}

/** @type {import('../form.js').Factory} */
export function members(field, ctx, scope) {
	const names = Object.keys(field.fields).filter((key) => hasInput(field.fields[key]));
	const nameField = nameFieldOf(field, names);
	const inner = entryScope(() => parts.current()?.get() ?? {});
	const name = ctx.make(nameField, inner);
	const parts = createParts(field, ctx, inner);

	// what both keys have goes along when another one is picked
	name.element.addEventListener('change', () => {
		const typed = parts.current()?.get() ?? {};
		parts.pick(name.get());
		parts.current()?.set(typed);
		ctx.update();
	});

	/** @param {import('../../schema/values.js').Row} row @param {import('../../schema/values.js').Row[]} others */
	const problems = ({ key, value }, others) => {
		if (!key) return [{ rest: '', text: problemText(nameField, 'required'), blocks: true, ofName: true }];
		if (others.some((row) => row.key === key))
			return [{ rest: '', text: problemText(nameField, 'unique', { value: key }), blocks: true, ofName: true }];
		if (!isBlank(value)) return [];
		// the file would not have the key
		const [first] = Object.keys(field.fields[key].fields);
		return [{ rest: first, text: problemText(field.fields[key], 'required'), blocks: true }];
	};
	const control = entries(field, ctx, scope, {
		element: el('div', {}, [el('div', { class: 'cfg-fields' }, [name.element]), parts.element]),
		scope: inner,
		sorted: true,
		fields: [{ field: nameField, pick: (row) => row.key }],
		read: () => ({ key: name.get() ?? '', value: parts.current()?.get() ?? {} }),
		write(row) {
			name.set(row.key);
			parts.pick(row.key);
			parts.current()?.set(row.value);
		},
		nameOf: (row) => row.key,
		problems,
		into(rest, rows) {
			const keys = rows.map((row) => row.key);
			const at = intoKey(rest, keys);
			return at && { index: keys.indexOf(at.name), rest: at.rest };
		},
		control: {
			...name,
			show(_saved, drafted) {
				const ofName = drafted.filter((item) => item.ofName);
				const ofValue = drafted.filter((item) => !item.ofName);
				name.show(ofName, ofName);
				parts.current()?.show(ofValue, ofValue);
			},
			find: (rest, open) => (rest && parts.current()?.find(rest, open)) || name.find(''),
			refresh: (file) => parts.current()?.refresh(file),
			pending: () => !!parts.current()?.pending(),
			broken: () => parts.current()?.broken() ?? [],
		},
	});
	return {
		...control,
		get: () =>
			Object.fromEntries(
				control
					.get()
					.filter(({ key }) => key)
					.map(({ key, value }) => [key, value]),
			),
		set: (value) => control.set(Object.entries(value || {}).map(([key, one]) => ({ key, value: one, from: key }))),
	};
}
