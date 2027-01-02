/* What the summary of a closed section says it holds. No DOM. */
import { isBlank } from '../schema/values.js';
import { t } from '../texts/t.js';
import { choiceLabel, labelOf, textOf } from './wording.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('../schema/resolve.js').Section} Section */

/**
 * A field of a section, its value and whether that is more than the default.
 *
 * @typedef {{ field: Field, value: any, filled: boolean }} Held
 */

const MAX_LENGTH = 40;

const shortened = (text) => (text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text);

const isList = ({ field }) => ['list', 'map', 'members'].includes(field.control);

function entryCount(value) {
	const count = Object.keys(value || {}).length;
	return count === 1 ? t('form.section.entry') : t('form.section.entries', { count });
}

/* the value in words; '' for one that has no short form */
function valueText(held) {
	const { field, value } = held;
	if (isList(held)) return entryCount(value);
	if (field.control === 'select') return choiceLabel(field, value);
	if (['choices', 'lines'].includes(field.control) && Array.isArray(value)) return value.join(', ');
	if (['text', 'textarea', 'number', 'hours'].includes(field.control)) return String(value);
	return '';
}

/**
 * @param {Section} section
 * @param {Held[]} held The fields of the section that are shown, in their order.
 */
export function summaryOf(section, held) {
	const filled = held.filter((one) => one.filled);
	if (!filled.length) {
		const empty = textOf(section, 'empty');
		if (empty) return t('form.section.emptyFor', { text: empty });
		return t(held.some(({ field }) => !isBlank(field.default)) ? 'form.section.defaults' : 'form.section.empty');
	}
	const [first] = filled;
	if (filled.length === 1 && isList(first)) return valueText(first);
	const text = shortened(`${labelOf(first.field)} ${valueText(first)}`.trim());
	return filled.length === 1
		? t('form.section.value', { first: text })
		: t('form.section.values', { count: filled.length, first: text });
}
