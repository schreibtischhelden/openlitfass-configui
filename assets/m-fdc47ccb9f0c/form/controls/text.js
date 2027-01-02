/* A text on one line, with the suggestions of the field. With a `format` the
   browser offers its own input for it, such as a calendar for a date. */
import { el } from '../../elements.js';
import { inputControl, setAttributes, typed } from './input.js';

/** @type {import('../form.js').Factory} */
export function text(field, ctx, scope) {
	const type = field.format || 'text';
	const input = setAttributes(/** @type {HTMLInputElement} */ (el('input', { type })), {
		maxlength: field.maxLength,
		list: field.suggest && ctx.suggestionsId(field.suggest),
	});
	/* an input for dates shows nothing for a value that is no date; the user
	   has to see what stands in the file */
	function write(value) {
		const shown = String(value);
		input.type = type;
		input.value = shown;
		if (input.value !== shown) input.type = 'text';
		return shown;
	}
	return inputControl(field, ctx, scope, { input, write, read: typed(field) });
}
