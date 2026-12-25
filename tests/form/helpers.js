/* A form in the page for the tests, and what a user does in it. */
import { createForm } from '../../site/assets/form/form.js';
import { resolve } from '../../site/assets/schema/resolve.js';

/** Lets the timers the form has set run. */
export const settle = () => new Promise((done) => setTimeout(done, 5));

export const schemaOf = (nodes, fields, more = {}) =>
	resolve('fixture', { o: nodes }, { migrated: true, fields, ...more });

/** Runs `use` with a form in the page and removes it again. */
export async function withForm(schema, options, use) {
	const form = createForm(schema, options);
	document.body.append(form.element);
	try {
		return await use(form);
	} finally {
		form.element.remove();
	}
}

/** Types a text into an input or picks an option. */
export function type(input, value) {
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Clicks the button with this text or accessible name. */
export function press(root, name) {
	const button = [...root.querySelectorAll('button')].find(
		(node) => (node.getAttribute('aria-label') || node.textContent) === name,
	);
	if (!button) throw new Error(`no button “${name}”`);
	button.click();
}

export const errorsOf = (root) =>
	[...root.querySelectorAll('.cfg-error:not([hidden])')].map((node) => node.textContent);

/** Opens the entry of a list by the name in its row. */
export function openRow(root, name) {
	const row = [...root.querySelectorAll('.cfg-row')].find(
		(node) => node.querySelector('.cfg-row-name').textContent === name,
	);
	if (!row) throw new Error(`no entry “${name}”`);
	row.click();
}
