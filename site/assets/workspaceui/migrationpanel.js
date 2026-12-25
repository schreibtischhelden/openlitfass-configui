/* openLitfass config: the start page: the warning for an instance in an
   older format: the update it offers and what it changes. Whether to update
   is asked on loading (formatdialog.js). */
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { changesByPath, updatedText } from './loadreport.js';

/* every change of the update, the version itself included */
function allChanges(plan) {
	return plan.steps
		.flatMap((step) => step.changes)
		.concat({ path: 'instance.json', text: `“schemaVersion” is set to “${plan.to}”.` });
}

/* one change per line, grouped by file */
function changeList(plan) {
	const changes = allChanges(plan);
	const byPath = changesByPath(changes);
	return el(
		'details',
		{ class: 'cfg-changes' },
		[el('summary', { text: `Show the ${changes.length}${changes.length === 1 ? ' change' : ' changes'}` })].concat(
			Object.keys(byPath).flatMap((path) => [
				el('h4', {}, [el('code', { text: path })]),
				el(
					'ul',
					{},
					byPath[path].map((text) => el('li', { text: text })),
				),
			]),
		),
	);
}

/* a theme that is added after the update keeps its old names */
function themeMissingNote(plan) {
	if (!plan.themeMissing) return [];
	return [
		el('p', {
			text: `${WS.THEME} is not loaded. If your instance has this file, add it first; otherwise its colours are not updated.`,
		}),
	];
}

function update(ws, plan) {
	try {
		const changed = WS.migrate();
		ws.status.textContent = updatedText(plan.to, changed);
	} catch (e) {
		ws.status.textContent = e.message;
	}
	ws.render();
	// the button is gone: go on with the next step
	ws.content.querySelector('[data-cfg-action="download"]')?.focus();
}

function keep(ws) {
	WS.keepFormat();
	ws.status.textContent = `The instance keeps its format: ${WS.schema().label}.`;
	ws.render();
	ws.content.querySelector('[data-cfg-action="update"]')?.focus();
}

function actions(ws, plan, kept) {
	const main = button(`Update to ${plan.to}`, () => update(ws, plan), `cfg-button${kept ? '' : ' cfg-primary'}`);
	main.dataset.cfgAction = 'update';
	if (kept) return [main];
	const stay = button('Keep the format', () => keep(ws));
	stay.dataset.cfgAction = 'keep';
	return [main, stay];
}

function migrationPanel(ws, plan) {
	const panel = el('section', { class: 'cfg-update', 'aria-labelledby': 'cfg-update-head' }, [
		el('h3', { id: 'cfg-update-head', text: `This instance has an older format: ${WS.schema().label}` }),
		el('p', {
			text: `openLitfass ${plan.to} still runs with it, but logs an error on every run. The forms and the saved files keep the older format until you update. The update changes the files in this browser only; they then need openLitfass ${plan.to} or newer.`,
		}),
		...themeMissingNote(plan),
	]);
	panel.append(el('p', { class: 'cfg-actions' }, actions(ws, plan, WS.formatKept())), changeList(plan));
	return panel;
}

export { changeList, migrationPanel, themeMissingNote };
