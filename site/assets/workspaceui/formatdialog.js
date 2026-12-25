/* openLitfass config: the start page: the question for an instance in an
   older format, asked before it is loaded. */
import { button, el } from '../elements.js';
import { schemaFor } from '../instanceschema.js';
import { changeList, themeMissingNote } from './migrationpanel.js';

const point = (name, text) => el('li', {}, [el('strong', { text: name }), ` ${text}`]);

function content(plan) {
	const name = typeof plan.config.name === 'string' && plan.config.name;
	return [
		el('h2', { id: 'cfg-format-head', text: `Update the format of ${name ? `“${name}”` : 'this instance'}?` }),
		el('p', {
			text: `The instance has an older format: ${schemaFor(plan.from).label}. openLitfass ${plan.to} still runs with it, but logs an error on every run.`,
		}),
		el('ul', {}, [
			point('Update:', `changes the files in this browser only. They then need openLitfass ${plan.to} or newer.`),
			point(
				'Keep the format:',
				'the forms and the saved files stay in the older format. The colours are read-only. You can update later on the start page.',
			),
		]),
		...themeMissingNote(plan),
	];
}

/**
 * Asks what to do with an instance in an older format. Closing the dialog
 * with Escape is cancelling.
 *
 * @param {any} plan what the update changes, from migrations.js
 * @returns {Promise<'update' | 'keep' | null>} null: load nothing
 */
export function askFormat(plan) {
	const dialog = /** @type {HTMLDialogElement} */ (
		el('dialog', { class: 'cfg-dialog', 'aria-labelledby': 'cfg-format-head' })
	);
	const answer = (text, value, cls) => button(text, () => dialog.close(value), cls);
	const update = answer(`Update to ${plan.to}`, 'update', 'cfg-button cfg-primary');
	update.setAttribute('autofocus', '');
	dialog.append(
		...content(plan),
		el('p', { class: 'cfg-actions' }, [answer('Cancel', ''), answer('Keep the format', 'keep'), update]),
		changeList(plan),
	);
	// not in the box of the start page, which takes dropped files
	document.body.append(dialog);
	return new Promise((resolve) => {
		dialog.addEventListener('close', () => {
			dialog.remove();
			const { returnValue } = dialog;
			resolve(returnValue === 'update' || returnValue === 'keep' ? returnValue : null);
		});
		dialog.showModal();
	});
}
