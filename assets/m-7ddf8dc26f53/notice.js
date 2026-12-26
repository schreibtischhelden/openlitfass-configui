/* openLitfass config: what a page just removed or discarded, with the way
   back. It stays until it is used or replaced. */
import { button, el } from './elements.js';

/** @typedef {{ text: string, undo: () => void, untilEdit?: boolean }} Notice */

/** @param {Notice} notice */
function noticeNode(notice) {
	const undo = button('Undo', () => notice.undo());
	undo.dataset.cfgAction = 'undo';
	return el('p', { class: 'cfg-notice' }, [el('span', { text: notice.text }), undo]);
}

/* rebuilds a bar; the focus stays on the button it was on */
function keepingFocus(box, build) {
	const active = /** @type {HTMLElement | null} */ (document.activeElement);
	const name = box.contains(active) ? active.dataset.cfgAction : '';
	build();
	if (name) focusAction(box, name);
}

function focusAction(box, name) {
	box.querySelector(`[data-cfg-action="${CSS.escape(name)}"]`)?.focus();
}

/* a button keepingFocus() finds again */
function actionButton(name, text, onclick, cls) {
	const node = button(text, onclick, cls);
	node.dataset.cfgAction = name;
	return node;
}

export { actionButton, focusAction, keepingFocus, noticeNode };
