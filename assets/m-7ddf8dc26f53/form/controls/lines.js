/* A list of texts or whole numbers, one per line; with `commas`, also
   separated by commas, and shown like that. */
import { el } from '../../elements.js';
import { problemText } from '../wording.js';
import { inputControl } from './input.js';

const linesOf = (text, separator) =>
	text
		.split(separator)
		.map((line) => line.trim())
		.filter(Boolean);
const isWhole = (line) => /^[+-]?\d+$/.test(line);

/** @type {import('../form.js').Factory} */
export function lines(field, ctx, scope) {
	const type = /** @type {any} */ (field.type);
	const ofNumbers = type?.l === 'i' || type?.l === 'u';
	const input = el('textarea', { rows: '3' });
	const split = (text) => linesOf(text, field.commas ? /[\n,]/ : '\n');
	return inputControl(field, ctx, scope, {
		input,
		write: (values) => [values].flat().join(field.commas ? ', ' : '\n'),
		read: (text) => (ofNumbers ? split(text).filter(isWhole).map(Number) : split(text)),
		problem: () => (ofNumbers && !split(input.value).every(isWhole) ? problemText(field, 'integers') : ''),
	});
}
