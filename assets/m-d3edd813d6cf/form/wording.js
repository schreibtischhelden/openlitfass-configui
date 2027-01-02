/* What a form says about a field: its label, its hint with the example, the
   default and the variable, and the texts of the problems the form finds by
   itself. No DOM. */
import { t, textKey } from '../texts/t.js';

/** @typedef {import('../schema/resolve.js').Field} Field */

const isText = (value) => typeof value === 'string' && value !== '';

/** @param {{ textKeys: string[] }} described @param {string} part @returns {string} '' if there is no such text */
export function textOf(described, part) {
	const key = textKey(described.textKeys, part);
	return key ? t(key) : '';
}

/** @param {Field} field */
export const labelOf = (field) => textOf(field, 'label') || field.path;

/** @param {Field} field @param {string | number} value One of `field.choices`. */
export const choiceLabel = (field, value) => textOf(field, `choice.${value}`) || String(value);

/** @param {Field} field */
function defaultText(field) {
	const value = field.default;
	if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return '';
	if (typeof value === 'boolean') return t(value ? 'form.on' : 'form.off');
	return [value]
		.flat()
		.map((one) => choiceLabel(field, one))
		.join(', ');
}

/**
 * The hint of a field, '' without one.
 *
 * @param {Field} field
 */
export function hintOf(field) {
	const example = textOf(field, 'example');
	const byDefault = defaultText(field);
	// the example comes last: a full stop after it would read as part of it
	return [
		textOf(field, 'hint'),
		byDefault && t('form.default', { value: byDefault }),
		field.env && t('form.env', { name: field.env }),
		example && t('form.example', { example }),
	]
		.filter(Boolean)
		.join(' ');
}

/**
 * The text of a problem the form finds by itself: the one of the field
 * (`<path>.error.<check>`) or the general one. A missing value is asked for
 * with the example of the field, or chosen where the field offers choices.
 *
 * @param {Field} field
 * @param {string} check 'required', 'min', …
 * @param {Record<string, string | number>} [params]
 */
export function problemText(field, check, params = {}) {
	const own = textKey(field.textKeys, `error.${check}`);
	const example = textOf(field, 'example');
	const label = labelOf(field);
	if (!own && check === 'required' && ['select', 'choices'].includes(field.control))
		return t('form.error.required.choose', { label });
	if (!own && check === 'required' && example) return t('form.error.required.example', { label, example });
	if (!own && check === 'pattern' && example) return t('form.error.pattern.example', { label, example });
	return t(own || `form.error.${check}`, { label, ...params });
}

/**
 * The name of an element of a list for the user: the value of its unique
 * field, else of its first text field that has one; '' without one.
 *
 * @param {Field} item
 * @param {any} value
 * @returns {string}
 */
export function entryName(item, value) {
	const fields = Object.entries(item.fields || {});
	const texts = [
		...fields.filter(([, field]) => field.unique),
		...fields.filter(([, field]) => field.type === 's' && field.control && field.input !== false),
	].map(([key]) => value?.[key]);
	return texts.find(isText) ?? '';
}

/** @param {string} name @param {number} index */
export const quoted = (name, index) => (name ? `“${name}”` : t('form.entry', { number: index + 1 }));
