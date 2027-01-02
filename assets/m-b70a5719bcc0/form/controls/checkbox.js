/* One checkbox for true or false. Without a value it shows the default. */
import { el } from '../../elements.js';
import { fieldFrame } from '../frame.js';

/** @type {import('../form.js').Factory} */
export function checkbox(field, ctx, scope) {
	const input = el('input', { type: 'checkbox' });
	const frame = fieldFrame(field, input, ctx, scope);
	let given;
	let shown = false;
	const set = (value) => {
		given = value;
		input.checked = (value ?? field.default) === true;
		shown = input.checked;
		frame.reset();
	};
	set(undefined);
	return {
		element: frame.element,
		get: () => (input.checked === shown ? given : input.checked),
		set,
		show: frame.show,
		find: frame.find,
	};
}
