/* openLitfass config: sources/<name>.json: the widgets for the category
   names whose form in the file is not a plain list. */
import { el } from '../../elements.js';
import { idOf } from '../../form/frame.js';
import { t } from '../../texts/t.js';

const linesOf = (text) =>
	text
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);

/* a text area with a label of its own, one name per line */
function namesInput(field, id) {
	const input = /** @type {HTMLTextAreaElement} */ (el('textarea', { rows: '3', id, name: field.path }));
	return { input, label: el('label', { for: id, class: 'cfg-label', text: t(`source.${field.path}.names.label`) }) };
}

/**
 * The categories to deny. In the file, an empty name stands for events
 * without a category; here it is a checkbox.
 *
 * @type {import('../../form/form.js').WidgetFactory}
 */
export function denyWidget({ deny: field }) {
	const { input, label } = namesInput(field, `${idOf(field.path)}-names`);
	const none = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox', name: `${field.path}.none` }));
	const noneLabel = el('label', { class: 'cfg-label' }, [
		none,
		el('span', { text: t('source.categoryFilter.deny.none.label') }),
	]);
	let given;
	let shown = '';
	const state = () => JSON.stringify([input.value, none.checked]);
	return {
		element: el('div', { class: 'cfg-fields' }, [
			el('div', { class: 'cfg-field' }, [label, input]),
			el('div', { class: 'cfg-field' }, [noneLabel]),
		]),
		get: () => ({ deny: state() === shown ? given : [...(none.checked ? [''] : []), ...linesOf(input.value)] }),
		set({ deny }) {
			given = deny;
			const names = [deny ?? []].flat();
			input.value = names.filter((name) => name !== '').join('\n');
			none.checked = names.includes('');
			shown = state();
		},
		find: () => input,
	};
}

/**
 * The categories whose attributes in the file say family-friendly, as a list
 * of names. Categories with other attributes stay as they are.
 *
 * @type {import('../../form/form.js').WidgetFactory}
 */
export function familyFriendlyWidget({ categoryAttributes: field }) {
	const { input, label } = namesInput(field, `${idOf(field.path)}-names`);
	/** @type {import('../../schema/values.js').Row[] | undefined} */
	let given;
	let shown = '';
	const isMarked = ({ value }) => value?.familyFriendly === true;
	const mark = (row) => ({ ...row, value: { ...row.value, familyFriendly: true } });
	function read() {
		const names = [...new Set(linesOf(input.value))];
		const rows = given || [];
		return [
			...rows
				.filter((row) => names.includes(row.key) || !isMarked(row))
				.map((row) => (names.includes(row.key) ? mark(row) : row)),
			...names.filter((name) => !rows.some(({ key }) => key === name)).map((key) => mark({ key })),
		];
	}
	return {
		element: el('div', { class: 'cfg-field' }, [label, input]),
		get: () => ({ categoryAttributes: input.value === shown ? given : read() }),
		set({ categoryAttributes }) {
			given = categoryAttributes;
			input.value = (given || [])
				.filter(isMarked)
				.map(({ key }) => key)
				.join('\n');
			shown = input.value;
		},
		find: () => input,
	};
}
