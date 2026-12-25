/* A section of a form: a <details> with the title as a heading in its
   <summary>, its introduction and its fields. The summary of a closed section
   says what it holds (summary.js) and how many problems it has; whether it
   holds values and problems is also in data-filled and data-problems. */
import { el } from '../elements.js';
import { t } from '../texts/t.js';
import { textOf } from './wording.js';

/** @typedef {import('../schema/resolve.js').Section} Section */

/**
 * @typedef {object} SectionState
 * @property {boolean} hidden
 * @property {boolean} filled Whether one of its fields has a value.
 * @property {number} problems
 * @property {string} holds What the summary says of it while it is closed.
 */

/** Opens every section that holds `node`, so that it can be seen and focused. */
export function openAround(node) {
	for (let box = node?.closest('details'); box; box = box.parentElement?.closest('details')) box.open = true;
}

const DOCS = 'https://docs.openlitfass.org/?page=';

/* the introduction and, after it, the link to the docs that goes with it */
function introOf(section) {
	if (!intro) return [];
	const [label, page] = [textOf(section, 'docs'), textOf(section, 'docsPage')];
	const link = label && page ? [' ', el('a', { href: DOCS + page, text: label })] : [];
	return [el('p', { class: 'cfg-section-intro' }, [intro, ...link])];
}

const problemCount = (count) => {
	if (!count) return '';
	return count === 1 ? t('form.section.problem') : t('form.section.problems', { count });
};

/**
 * @param {Section} section
 * @param {{ level: number, prefix: string }} at The level of the heading and what its id starts with.
 */
export function createSection(section, { level, prefix }) {
	const id = `${prefix}${section.id}`;
	const intro = textOf(section, 'intro');
	const heading = el(`h${level}`, { id, text: textOf(section, 'title') || section.id });
	const holds = el('span', { class: 'cfg-section-holds' });
	const problems = el('span', { class: 'cfg-section-problems', hidden: '' });
	const summary = el('summary', {}, [heading, ' ', el('span', { class: 'cfg-section-state' }, [holds, ' ', problems])]);
	const body = el('div', { class: 'cfg-section-body' });
	const element = /** @type {HTMLDetailsElement} */ (
		el('details', { class: 'cfg-section', 'data-section': section.id, 'aria-labelledby': id }, [
			summary,
			...introOf(section),
			body,
		])
	);
	/** @type {SectionState} */
	const state = { hidden: false, filled: false, problems: 0, holds: '' };
	return {
		id: section.id,
		section,
		element,
		body,
		state,
		/** @param {Partial<SectionState>} now */
		update(now) {
			Object.assign(state, now);
			element.hidden = state.hidden;
			element.toggleAttribute('data-filled', state.filled);
			element.dataset.problems = String(state.problems);
			holds.textContent = state.holds;
			problems.textContent = problemCount(state.problems);
			problems.hidden = !state.problems;
		},
	};
}
