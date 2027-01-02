/* The rows of the hours editor (hours.js): one per rule, with its days, whether
   it is closed, and its times. A change that adds or removes inputs goes
   through `rebuild`, which draws the rows anew and focuses what it names. */
import { button, el } from '../../elements.js';
import { DAYS } from '../../hoursrows.js';
import { t } from '../../texts/t.js';

/** @typedef {import('../../hoursrows.js').Row} Row */
/** @typedef {{ id: string, rows: Row[], rebuild: (focus: string) => void }} View */

/** @param {string} label @param {HTMLInputElement} input */
export const labelled = (label, input) =>
	el('label', { class: 'cfg-hours-time' }, [el('span', { text: label }), input]);

/** A checkbox or a text input that stands for a part of row `i`. */
function partInput(type, i, part) {
	const input = /** @type {HTMLInputElement} */ (el('input', { type }));
	input.dataset.row = String(i);
	input.dataset.part = part;
	return input;
}

function timeInput(row, i, at, key) {
	const input = partInput('text', i, 'time');
	input.className = 'cfg-hours-input';
	input.inputMode = 'numeric';
	input.maxLength = 5;
	input.autocomplete = 'off';
	input.value = row.spans[at][key];
	input.addEventListener('input', () => {
		row.spans[at][key] = input.value.trim();
	});
	return labelled(t(`form.hours.${key}`), input);
}

/** @param {View} view @param {Row} row @param {number} i */
function spansOf({ id, rebuild }, row, i) {
	const lines = row.spans.map((_, at) => {
		const parts = [timeInput(row, i, at, 'from'), timeInput(row, i, at, 'until')];
		if (row.spans.length > 1) {
			const remove = button(t('form.hours.removeTime'), () => {
				row.spans.splice(at, 1);
				rebuild(`[data-row="${i}"][data-part="time"]`);
			});
			remove.setAttribute('aria-label', t('form.hours.removeTime.of', { number: at + 1, row: i + 1 }));
			parts.push(remove);
		}
		return el('div', { class: 'cfg-hours-span' }, parts);
	});
	const add = button(t('form.hours.addTime'), () => {
		row.spans.push({ from: '', until: '' });
		rebuild(`#${id}-row-${i} .cfg-hours-span:nth-child(${row.spans.length}) input`);
	});
	return el('div', { class: 'cfg-hours-spans' }, [...lines, add]);
}

/** @param {View} view @param {Row} row @param {number} i */
function rowElement(view, row, i) {
	const { id, rows, rebuild } = view;
	const days = DAYS.map((day) => {
		const input = partInput('checkbox', i, 'day');
		input.checked = row.days.includes(day);
		input.addEventListener('change', () => {
			row.days = DAYS.filter((one) => (one === day ? input.checked : row.days.includes(one)));
		});
		return el('label', {}, [input, t(`form.hours.day.${day}`)]);
	});
	const closed = partInput('checkbox', i, 'closed');
	closed.checked = row.closed;
	closed.addEventListener('change', () => {
		row.closed = closed.checked;
		rebuild(`[data-row="${i}"][data-part="closed"]`);
	});
	const remove = button(t('form.hours.removeRow'), () => {
		rows.splice(i, 1);
		rebuild(rows.length ? `[data-row="${Math.max(i - 1, 0)}"]` : '.cfg-hours-new');
	});
	remove.setAttribute('aria-label', t('form.hours.removeRow.of', { number: i + 1 }));
	return el('fieldset', { class: 'cfg-hours-row', id: `${id}-row-${i}` }, [
		el('legend', { text: t('form.hours.row', { number: i + 1 }) }),
		el('div', { class: 'cfg-choices' }, days),
		el('div', { class: 'cfg-choices' }, [el('label', {}, [closed, t('form.hours.closed')])]),
		...(row.closed ? [] : [spansOf(view, row, i)]),
		remove,
	]);
}

const emptyRow = () => ({ days: [], closed: false, spans: [{ from: '', until: '' }] });

/**
 * The rows and, below them, the buttons for a new one and for the text.
 *
 * @param {View} view
 * @param {() => void} toText
 */
export function rowElements(view, toText) {
	const { rows, rebuild } = view;
	const add = button(t('form.hours.addRow'), () => {
		rows.push(emptyRow());
		rebuild(`[data-row="${rows.length - 1}"]`);
	});
	add.classList.add('cfg-hours-new');
	const actions = el('div', { class: 'cfg-hours-actions' }, [add, button(t('form.hours.asText'), toText)]);
	return [...rows.map((row, i) => rowElement(view, row, i)), actions];
}
