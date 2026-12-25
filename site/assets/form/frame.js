/* What stands around the input of a field: label, hint and error, tied to it
   with ids. The order is label, hint, input, error. */
import { el } from '../elements.js';
import { t } from '../texts/t.js';
import { hintOf, labelOf } from './wording.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('./form.js').Scope} Scope */
/** @typedef {import('./form.js').Shown} Shown */
/** @typedef {import('./form.js').Context} Context */

/**
 * The id of the input of a field. Every path of the schema is in the page
 * once, as a list is edited one entry at a time.
 *
 * @param {string} path
 */
export const idOf = (path) => `field-${path.replace(/[^\w-]+/g, '-') || 'file'}`;

const requiredMark = (field) =>
	field.required ? [el('span', { class: 'cfg-required', text: ` ${t('form.required')}` })] : [];

/** @param {Field} field @param {string} id */
function hintNode(field, id) {
	const text = hintOf(field);
	return text ? el('p', { class: 'cfg-hint', id: `${id}-hint`, text }) : null;
}

/* the error line of a field and the ids its input is described by; `marked`:
   the inputs that are invalid with it */
function errorLine(id, hint, described, marked) {
	const node = el('p', { class: 'cfg-error', id: `${id}-error`, hidden: '' });
	const describe = (hasError) => {
		const ids = [hint?.id, hasError && node.id].filter(Boolean).join(' ');
		if (ids) described.setAttribute('aria-describedby', ids);
		else described.removeAttribute('aria-describedby');
	};
	describe(false);
	return {
		node,
		/** @param {string[]} texts */
		show(texts) {
			const text = [...new Set(texts)].join(' ');
			if (node.textContent === text) return;
			node.textContent = text;
			node.hidden = !text;
			describe(!!text);
			for (const input of marked) input.setAttribute('aria-invalid', String(!!text));
		},
	};
}

/**
 * Which problems of a control are shown: none before the user has left it,
 * unless the object it is in shows all of its problems.
 *
 * @param {HTMLElement} element
 * @param {(texts: string[]) => void} show
 * @param {Context} ctx
 * @param {Scope} scope
 */
function visibility(element, show, ctx, scope) {
	let left = false;
	element.addEventListener('focusout', (event) => {
		if (left || element.contains(/** @type {Node | null} */ (event.relatedTarget))) return;
		ctx.afterLeaving(() => {
			left = true;
		});
	});
	return {
		/**
		 * @param {Shown[]} saved
		 * @param {Shown[]} drafted
		 * @returns {Shown[]} those that are shown
		 */
		show(saved, drafted) {
			const all = scope.draft ? drafted : saved;
			const items = left || scope.revealed ? all : [];
			show(items.map(({ text }) => text));
			return items;
		},
		reset() {
			left = false;
		},
	};
}

/**
 * The frame of a field with one input.
 *
 * @param {Field} field
 * @param {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} input
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {HTMLElement} [box] What stands in the place of the input and holds it.
 */
export function fieldFrame(field, input, ctx, scope, box = input) {
	const id = idOf(field.path);
	input.id = id;
	input.name = field.path;
	if (field.required && input.type !== 'checkbox') {
		input.required = true;
		// else an empty one is read as invalid before anything was typed
		input.setAttribute('aria-invalid', 'false');
	}
	const hint = hintNode(field, id);
	const text = [labelOf(field), ...requiredMark(field)];
	const error = errorLine(id, hint, input, [input]);
	const isCheckbox = input.type === 'checkbox';
	const label = el('label', { for: id, class: 'cfg-label' }, isCheckbox ? [input, el('span', {}, text)] : text);
	const parts = isCheckbox ? [label, hint, error.node] : [label, hint, box, error.node];
	const element = el('div', { class: 'cfg-field' }, parts.filter(Boolean));
	return { element, find: () => input, ...visibility(element, error.show, ctx, scope) };
}

/**
 * The frame of a field with several inputs: a group with the label as its
 * legend.
 *
 * @param {Field} field
 * @param {HTMLElement[]} content
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {HTMLElement[]} [marked] The inputs that are invalid with the field itself.
 */
export function groupFrame(field, content, ctx, scope, marked = []) {
	const id = idOf(field.path);
	const hint = hintNode(field, id);
	const element = el('fieldset', { class: 'cfg-field cfg-group-field', id });
	const error = errorLine(id, hint, element, marked);
	const legend = el('legend', { class: 'cfg-label' }, [labelOf(field), ...requiredMark(field)]);
	element.append(...[legend, hint, ...content, error.node].filter(Boolean));
	const first = () => /** @type {HTMLElement | null} */ (element.querySelector('input, textarea, select, button'));
	return { element, find: first, ...visibility(element, error.show, ctx, scope) };
}
