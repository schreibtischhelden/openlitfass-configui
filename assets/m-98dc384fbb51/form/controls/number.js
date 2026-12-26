/* A number, whole or with decimals by the type of the key. */
import { el } from '../../elements.js';
import { problemText } from '../wording.js';
import { inputControl, setAttributes } from './input.js';

/** @type {import('../form.js').Factory} */
export function number(field, ctx, scope) {
	const step = field.step ?? (field.type === 'f' ? 'any' : 1);
	const input = setAttributes(el('input', { type: 'number' }), { min: field.min, max: field.max, step });
	return inputControl(field, ctx, scope, {
		input,
		write: String,
		read: (text) => (text === '' ? undefined : Number(text)),
		// the browser gives no text for what is not a number
		problem: () => (input.validity.badInput ? problemText(field, 'number') : ''),
	});
}
