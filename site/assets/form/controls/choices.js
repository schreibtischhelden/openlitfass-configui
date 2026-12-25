/* A list of texts as one checkbox per choice. Values of the file that are
   none of the choices get a checkbox too. */
import { el } from '../../elements.js';
import { choiceFor } from '../../schema/values.js';
import { groupFrame, idOf } from '../frame.js';
import { choiceLabel } from '../wording.js';

/** @type {import('../form.js').Factory} */
export function choices(field, ctx, scope) {
	const boxes = el('div', { class: 'cfg-choices' });
	/** @type {HTMLElement[]} */
	const inputs = [];
	const frame = groupFrame(field, [boxes], ctx, scope, () => inputs);
	let given;
	let shown = '';
	const checked = () => inputs.filter((/** @type {any} */ input) => input.checked).map((input) => input.dataset.value);

	const build = (values) => {
		const selected = Array.isArray(values) ? values.map((value) => String(choiceFor(field, value) ?? value)) : [];
		const offered = [...new Set([...field.choices.map(String), ...selected])];
		inputs.length = 0;
		boxes.replaceChildren(
			...offered.map((value, i) => {
				const input = el('input', { type: 'checkbox', name: field.path, id: `${idOf(field.path)}-${i}`, value });
				input.dataset.value = value;
				input.checked = selected.includes(value);
				inputs.push(input);
				return el('label', {}, [input, choiceLabel(field, value)]);
			}),
		);
	};
	const set = (values) => {
		given = values;
		build(values);
		shown = checked().join('\n');
		frame.reset();
	};
	set(undefined);
	return {
		element: frame.element,
		get: () => (checked().join('\n') === shown ? given : checked()),
		set,
		show: frame.show,
		find: () => inputs[0],
	};
}
