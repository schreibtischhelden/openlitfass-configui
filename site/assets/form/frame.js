/* What stands around the input of a field: label, hint and error, tied to it
   with ids. The order is label, hint, input, error. In a group of several
   fields the error stands below the hint of the group and every input of the
   group points to it. */
import { el } from '../elements.js';
import { t } from '../texts/t.js';
import { hintOf, labelOf } from './wording.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('./form.js').Scope} Scope */
/** @typedef {import('./form.js').Shown} Shown */
/** @typedef {import('./form.js').Context} Context */

const INPUTS = 'input, textarea, select';

/**
 * The id of the input of a field. Every path of the schema is in the page
 * once, as a list is edited one entry at a time.
 *
 * @param {string} path
 */
export const idOf = (path) => `field-${path.replace(/[^\w-]+/g, '-') || 'file'}`;

/** @param {Field} field */
export const requiredMark = (field) =>
	field.required ? [el('span', { class: 'cfg-required', text: ` ${t('form.required')}` })] : [];

/**
 * Adds or removes one id in `aria-describedby`; several error lines can
 * describe the same input.
 *
 * @param {Element} node
 * @param {string} id
 * @param {boolean} isOn
 */
export function describe(node, id, isOn) {
	const ids = (node.getAttribute('aria-describedby') || '').split(' ').filter((one) => one && one !== id);
	if (isOn) ids.push(id);
	if (ids.length) node.setAttribute('aria-describedby', ids.join(' '));
	else node.removeAttribute('aria-describedby');
}

/* the error lines that make an input invalid: it stays so while one does */
const causes = new WeakMap();

function invalidate(input, id, isOn) {
	const own = causes.get(input) || new Set();
	if (isOn) own.add(id);
	else own.delete(id);
	causes.set(input, own);
	if (isOn || input.hasAttribute('aria-invalid')) input.setAttribute('aria-invalid', String(own.size > 0));
}

/**
 * The line with the texts of the problems.
 *
 * @param {string} id
 * @param {() => Element[]} described The elements the line describes.
 * @param {(items: Shown[]) => (Element | null)[]} invalid The inputs that are wrong or missing.
 */
function errorLine(id, described, invalid) {
	const node = el('p', { class: 'cfg-error', id: `${id}-error`, hidden: '' });
	let tied = [];
	let marked = [];
	return {
		node,
		/** @param {Shown[]} items */
		show(items) {
			const text = [...new Set(items.map((item) => item.text))].join(' ');
			if (node.textContent !== text) node.textContent = text;
			node.hidden = !text;
			// a control may build its inputs anew, so they are tied every time
			for (const element of tied) describe(element, node.id, false);
			for (const input of marked) invalidate(input, node.id, false);
			tied = text ? described() : [];
			marked = text ? invalid(items).filter(Boolean) : [];
			for (const element of tied) describe(element, node.id, true);
			for (const input of marked) invalidate(input, node.id, true);
		},
	};
}

/**
 * Which problems of a control are shown: none before the user has left it,
 * unless the object it is in shows all of its problems.
 *
 * @param {HTMLElement} element
 * @param {(items: Shown[]) => void} show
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
			show(items);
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
	if (hint) describe(input, hint.id, true);
	const text = [labelOf(field), ...requiredMark(field)];
	const error = errorLine(
		id,
		() => [input],
		() => [input],
	);
	const isCheckbox = input.type === 'checkbox';
	const label = el('label', { for: id, class: 'cfg-label' }, isCheckbox ? [input, el('span', {}, text)] : text);
	const parts = isCheckbox ? [label, hint, error.node] : [label, hint, box, error.node];
	const element = el('div', { class: 'cfg-field' }, parts.filter(Boolean));
	return { element, find: () => input, ...visibility(element, error.show, ctx, scope) };
}

/** @param {Field} field @param {string} id */
function hintNode(field, id) {
	const text = hintOf(field);
	return text ? el('p', { class: 'cfg-hint', id: `${id}-hint`, text }) : null;
}

/**
 * The frame of a field with several inputs: a group with the label as its
 * legend.
 *
 * @param {Field} field
 * @param {HTMLElement[]} content
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {(items: Shown[]) => (Element | null)[]} [invalid] The inputs that a problem of the group is about.
 */
export function groupFrame(field, content, ctx, scope, invalid = () => []) {
	const id = idOf(field.path);
	const hint = hintNode(field, id);
	const element = el('fieldset', { class: 'cfg-field cfg-group-field', id });
	if (hint) describe(element, hint.id, true);
	const error = errorLine(id, () => [element, ...element.querySelectorAll(INPUTS)], invalid);
	const legend = el('legend', { class: 'cfg-label' }, [labelOf(field), ...requiredMark(field)]);
	element.append(...[legend, hint, error.node, ...content].filter(Boolean));
	const first = () => /** @type {HTMLElement | null} */ (element.querySelector(`${INPUTS}, button`));
	return { element, find: first, ...visibility(element, error.show, ctx, scope) };
}
