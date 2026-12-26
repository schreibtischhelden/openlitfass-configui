/* The path data of an icon, with the icon picker and a preview. */
import { el } from '../../elements.js';
import { iconTools } from '../../iconfield.js';
import { parseIcon } from '../../iconpaths.js';
import { inputControl } from './input.js';

/* what the picker searches for at first: the first text beside the icon */
const nameBeside = (values) => Object.values(values).find((value) => typeof value === 'string') || '';

/** @type {import('../form.js').Factory} */
export function icon(field, ctx, scope) {
	const input = el('textarea', { rows: '4' });
	const tools = iconTools(input, () => nameBeside(scope.values()));
	const control = inputControl(field, ctx, scope, {
		input,
		box: el('div', {}, [input, ...tools.elements]),
		write: (paths) => [paths].flat().join('\n'),
		read: (text) => parseIcon(text).paths,
	});
	return {
		...control,
		set(value) {
			control.set(value);
			tools.update();
		},
	};
}
