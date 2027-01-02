/* What the controls with one input share. The value given to a control comes
   back as it is until the user changes the input, so that a file is not
   rewritten by being shown. */
import { fieldFrame } from '../frame.js';

/** @typedef {import('../../schema/resolve.js').Field} Field */
/** @typedef {import('../form.js').Context} Context */
/** @typedef {import('../form.js').Scope} Scope */
/** @typedef {import('../form.js').Control} Control */

/**
 * @param {Field} field
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {object} parts
 * @param {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} parts.input
 * @param {(value: any) => string} parts.write The value as the input shows it.
 * @param {(text: string) => any} parts.read
 * @param {() => string} [parts.problem] Why the input stands for no value, '' if it does.
 * @param {HTMLElement} [parts.box] What stands in the place of the input and holds it.
 * @returns {Control}
 */
export function inputControl(field, ctx, scope, { input, write, read, problem, box }) {
	const frame = fieldFrame(field, input, ctx, scope, box);
	let given;
	let shown = input.value;
	return {
		element: frame.element,
		get: () => (input.value === shown ? given : read(input.value)),
		set(value) {
			given = value;
			input.value = value === undefined || value === null ? '' : write(value);
			shown = input.value;
			frame.reset();
		},
		show: frame.show,
		find: frame.find,
		broken() {
			const text = problem?.();
			return text ? [{ rest: '', text, blocks: true }] : [];
		},
	};
}

/** The text of an input without the spaces around it, unless the field keeps them. */
export const typed = (field) => (field.raw ? (text) => text : (text) => text.trim());

/** Sets the attributes that have a value. */
export function setAttributes(input, attributes) {
	for (const [name, value] of Object.entries(attributes)) {
		if (value !== undefined) input.setAttribute(name, String(value));
	}
	return input;
}
