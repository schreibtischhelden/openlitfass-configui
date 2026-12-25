/* A section of a form: its heading, its introduction and its fields. What a
   closed section would have to say, whether it holds values and problems, is
   in its attributes data-filled and data-problems. */
import { el } from '../elements.js';
import { textOf } from './wording.js';

/** @typedef {import('../schema/resolve.js').Section} Section */

/**
 * @typedef {object} SectionState
 * @property {boolean} hidden
 * @property {boolean} filled Whether one of its fields has a value.
 * @property {number} problems
 */

/**
 * @param {Section} section
 * @param {{ level: number, prefix: string }} at The level of the heading and what its id starts with.
 */
export function createSection(section, { level, prefix }) {
	const id = `${prefix}${section.id}`;
	const intro = textOf(section, 'intro');
	const heading = el(`h${level}`, { id, text: textOf(section, 'title') || section.id });
	const body = el('div', { class: 'cfg-section-body' });
	const element = el('section', { class: 'cfg-section', 'data-section': section.id, 'aria-labelledby': id }, [
		heading,
		...(intro ? [el('p', { text: intro })] : []),
		body,
	]);
	/** @type {SectionState} */
	const state = { hidden: false, filled: false, problems: 0 };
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
		},
	};
}
