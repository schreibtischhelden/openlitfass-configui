/* A text on several lines. */
import { el } from '../../elements.js';
import { inputControl, setAttributes, typed } from './input.js';

/** @type {import('../form.js').Factory} */
export function textarea(field, ctx, scope) {
	const input = setAttributes(el('textarea', { rows: '4', class: 'cfg-prose' }), { maxlength: field.maxLength });
	return inputControl(field, ctx, scope, { input, write: String, read: typed(field) });
}
