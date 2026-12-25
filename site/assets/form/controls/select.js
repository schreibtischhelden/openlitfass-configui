/* One of the choices of the field. A value of the file that is none of them
   is offered as well, so that it can be seen and is not lost. */
import { el } from '../../elements.js';
import { choiceFor } from '../../schema/values.js';
import { t } from '../../texts/t.js';
import { choiceLabel, textOf } from '../wording.js';
import { inputControl } from './input.js';

function emptyText(field) {
	const own = textOf(field, 'unset');
	if (own) return own;
	const value = field.default;
	if (value !== undefined && value !== '') return t('form.unset.default', { value: choiceLabel(field, value) });
	return t(field.required ? 'form.choose' : 'form.unset');
}

/** @type {import('../form.js').Factory} */
export function select(field, ctx, scope) {
	const option = (value) => el('option', { value: String(value), text: choiceLabel(field, value) });
	const input = el('select', {}, [el('option', { value: '', text: emptyText(field) }), ...field.choices.map(option)]);
	const known = new Map(field.choices.map((value) => [String(value), value]));
	const control = inputControl(field, ctx, scope, {
		input,
		write: (value) => String(choiceFor(field, value) ?? value),
		read: (text) => (text === '' ? undefined : (known.get(text) ?? text)),
	});
	let foreign = null;
	return {
		...control,
		set(value) {
			foreign?.remove();
			const text = value === undefined || value === null ? '' : String(value);
			foreign = text && choiceFor(field, value) === undefined ? el('option', { value: text, text }) : null;
			if (foreign) input.append(foreign);
			control.set(value);
		},
	};
}
