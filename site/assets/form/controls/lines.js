/* A list of texts or whole numbers, one per line. */
import { el } from '../../elements.js';
import { problemText } from '../wording.js';
import { inputControl } from './input.js';

const linesOf = (text) =>
	text
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);
const isWhole = (line) => /^[+-]?\d+$/.test(line);

/** @type {import('../form.js').Factory} */
export function lines(field, ctx, scope) {
	const type = /** @type {any} */ (field.type);
	const ofNumbers = type?.l === 'i' || type?.l === 'u';
	const input = el('textarea', { rows: '3' });
	return inputControl(field, ctx, scope, {
		input,
		write: (values) => [values].flat().join('\n'),
		read: (text) => (ofNumbers ? linesOf(text).filter(isWhole).map(Number) : linesOf(text)),
		problem: () => (ofNumbers && !linesOf(input.value).every(isWhole) ? problemText(field, 'integers') : ''),
	});
}
