/* The "Find" field of a long list of entries, with the number of hits. */
import { button, el } from '../elements.js';
import { t } from '../texts/t.js';

/** From this number of entries a list has the field. */
export const FIND_FROM = 20;

let count = 0;

/** @param {() => void} changed The query is another one. */
export function findBar(changed) {
	const id = `cfg-find-${++count}`;
	const input = /** @type {HTMLInputElement} */ (el('input', { type: 'search', id }));
	const hits = el('span', { class: 'cfg-find-hits', role: 'status' });
	const nothing = el('p', { class: 'cfg-empty', hidden: '' });
	const reset = button(t('form.list.clearSearch'), () => {
		input.value = '';
		changed();
		input.focus();
	});
	const label = el('label', { for: id, text: t('form.list.find') });
	const element = el('div', { class: 'cfg-find', hidden: '' }, [label, input, hits, nothing, reset]);
	// searching changes nothing in the file
	for (const type of ['input', 'change']) {
		input.addEventListener(type, (event) => {
			event.stopPropagation();
			changed();
		});
	}
	return {
		element,
		clear() {
			input.value = '';
		},
		/**
		 * Hides the entries the query does not match, but never the open one.
		 *
		 * @param {HTMLElement[]} items
		 * @param {string[]} texts What each entry says.
		 * @param {number} open
		 */
		apply(items, texts, open) {
			element.hidden = items.length < FIND_FROM;
			const query = element.hidden ? '' : input.value.trim().toLowerCase();
			let found = 0;
			items.forEach((item, i) => {
				const isHit = texts[i].toLowerCase().includes(query);
				if (isHit) found++;
				item.hidden = !isHit && i !== open;
			});
			const hasQuery = !!query;
			hits.textContent = hasQuery ? t('form.list.hits', { found, total: items.length }) : '';
			nothing.textContent = found ? '' : t('form.list.noHits', { query: input.value.trim(), total: items.length });
			nothing.hidden = !!found || !hasQuery;
			reset.hidden = !hasQuery;
		},
	};
}
