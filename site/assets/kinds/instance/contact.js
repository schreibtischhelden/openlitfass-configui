/* openLitfass config: the input for the User-Agent contact. Until the user
   enters one, it shows the base URL, which the core falls back to; that is
   not written into the file. */
import { el } from '../../elements.js';
import { labelOf } from '../../form/wording.js';

const textOf = (value) => (value === undefined || value === null ? '' : String(value));

/** @type {import('../../form/form.js').WidgetFactory} */
export function contactWidget({ userAgentContact: field }) {
	const input = el('input', { type: 'text', name: field.path, 'aria-label': labelOf(field) });
	let given;
	let base = '';
	// whether the contact is one of its own; null until the base URL is known
	let isOwn = null;
	let isEdited = false;

	const hasFocus = () => document.activeElement === input;
	const follow = () => {
		// not while the user has emptied it to type another one
		if (isOwn === false && !hasFocus()) input.value = base;
	};
	input.addEventListener('input', () => {
		isEdited = true;
		isOwn = input.value.trim() !== '';
	});
	input.addEventListener('blur', follow);

	return {
		element: input,
		get() {
			if (isOwn === null || (isOwn && !isEdited)) return { userAgentContact: given };
			const contact = input.value.trim();
			if (isOwn && contact !== base) return { userAgentContact: contact };
			// one the file sets although it is the base URL stays while it is
			return { userAgentContact: given === base ? given : undefined };
		},
		set({ userAgentContact }) {
			given = userAgentContact;
			input.value = textOf(given);
			isOwn = null;
			isEdited = false;
		},
		refresh({ values }) {
			base = textOf(values.baseUrl);
			isOwn ??= textOf(given) !== '' && given !== base;
			follow();
		},
		show(items) {
			input.setAttribute('aria-invalid', String(items.length > 0 && !hasFocus()));
		},
		find: () => input,
	};
}
