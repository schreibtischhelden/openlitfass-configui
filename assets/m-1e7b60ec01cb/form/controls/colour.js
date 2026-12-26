/* A colour as text, with the colour input of the browser beside it. */
import { parse, toHex } from '../../colour.js';
import { el } from '../../elements.js';
import { t } from '../../texts/t.js';
import { labelOf } from '../wording.js';
import { inputControl } from './input.js';

/** @type {import('../form.js').Factory} */
export function colour(field, ctx, scope) {
	const input = el('input', { type: 'text' });
	const picker = el('input', {
		type: 'color',
		class: 'cfg-colour',
		'aria-label': t('form.pick', { label: labelOf(field) }),
	});
	const follow = () => {
		const value = parse(input.value || field.default);
		if (value) picker.value = toHex(value);
	};
	input.addEventListener('input', follow);
	picker.addEventListener('input', () => {
		input.value = picker.value.toUpperCase();
	});
	const control = inputControl(field, ctx, scope, {
		input,
		box: el('div', { class: 'cfg-inline' }, [input, picker]),
		write: String,
		read: (text) => text.trim(),
	});
	return {
		...control,
		set(value) {
			control.set(value);
			follow();
		},
	};
}
