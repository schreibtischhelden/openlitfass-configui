/* An opening_hours text, edited as rows of weekdays and times. A text the rows
   cannot show, and whoever prefers it, is edited as text. The value of the
   file comes back as it is until the user changes something. */
import { button, el } from '../../elements.js';
import { isUntouched, readRows, rowProblem, writeRows } from '../../hoursrows.js';
import { t } from '../../texts/t.js';
import { groupFrame, idOf } from '../frame.js';
import { labelled, rowElements } from './hoursview.js';

/** @typedef {import('../../hoursrows.js').Row} Row */

/** @param {Row[]} rows @returns {[number, string][]} the rows that lack something, and what */
const lacking = (rows) =>
	rows.flatMap((row, i) => {
		const problem = isUntouched(row) ? '' : rowProblem(row);
		return problem ? [/** @type {[number, string]} */ ([i, problem])] : [];
	});

/* the plain text input, with "Edit as rows" and why that cannot be used */
function textPart(field, id, toRows) {
	const input = /** @type {HTMLInputElement} */ (
		el('input', { type: 'text', id: `${id}-text`, name: field.path, spellcheck: 'false' })
	);
	if (field.maxLength !== undefined) input.maxLength = field.maxLength;
	const asRows = button(t('form.hours.asRows'), toRows);
	const why = el('p', { class: 'cfg-hint', id: `${id}-why`, text: t('form.hours.noRows') });
	function offer() {
		const readable = !!readRows(input.value);
		why.hidden = readable;
		asRows.setAttribute('aria-disabled', String(!readable));
		if (readable) asRows.removeAttribute('aria-describedby');
		else asRows.setAttribute('aria-describedby', why.id);
	}
	input.addEventListener('input', offer);
	return {
		input,
		elements() {
			offer();
			return [labelled(t('form.hours.text'), input), why, asRows];
		},
	};
}

/** @type {import('../form.js').Factory} */
export function hours(field, ctx, scope) {
	const id = idOf(field.path);
	const box = el('div', { class: 'cfg-hours' });
	/** @type {Row[]} */
	let rows = [];
	let asText = false;
	let given;
	let changed = false;
	const plain = textPart(field, id, () => toMode('rows'));
	const text = plain.input;

	/* the inputs a problem is about */
	const wrong = () => {
		if (asText) return [text];
		const parts = { days: 'day', times: 'time' };
		return lacking(rows).flatMap(([i, lack]) => [
			...box.querySelectorAll(`[data-row="${i}"][data-part="${parts[lack]}"]`),
		]);
	};
	const frame = groupFrame(field, [box], ctx, scope, wrong);

	/* a change of the rows that fires no input event */
	function rebuild(focus) {
		changed = true;
		draw();
		/** @type {HTMLElement | null} */ (box.querySelector(focus))?.focus();
		ctx.changed();
	}

	function toMode(mode) {
		if (mode === 'text') {
			if (changed) text.value = writeRows(rows);
			asText = true;
		} else {
			const read = readRows(text.value);
			if (!read) return;
			rows = read;
			asText = false;
		}
		draw();
		/** @type {HTMLElement | null} */ (box.querySelector('input, button'))?.focus();
		frame.reset();
		ctx.changed();
	}

	function draw() {
		const view = { id, rows, rebuild };
		box.replaceChildren(...(asText ? plain.elements() : rowElements(view, () => toMode('text'))));
	}

	box.addEventListener('input', () => {
		changed = true;
	});

	return {
		element: frame.element,
		get: () => (changed ? (asText ? text.value.trim() : writeRows(rows)) : given),
		set(value) {
			given = value;
			changed = false;
			text.value = value === undefined || value === null ? '' : String(value);
			const read = readRows(text.value);
			asText = !read;
			rows = read || [];
			draw();
			frame.reset();
		},
		show: frame.show,
		find: () => /** @type {HTMLElement | null} */ (box.querySelector('input, button')),
		broken: () =>
			asText
				? []
				: lacking(rows).map(([i, lack]) => ({
						rest: '',
						text: t(`form.hours.lacks.${lack}`, { number: i + 1 }),
						blocks: true,
					})),
	};
}
