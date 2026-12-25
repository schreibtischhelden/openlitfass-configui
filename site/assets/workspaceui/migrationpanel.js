/* openLitfass config: the start page: the warning for an instance in an
   older format: the update it offers and what it changes. */
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { changesByPath } from './loadreport.js';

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
		{},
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

function update(ws, plan) {
	try {
		const changed = WS.migrate();
		ws.status.textContent = `Updated to ${plan.to}. Changed: ${changed.join(', ')}. Download the ZIP and put the files into your instance.`;
	} catch (e) {
		ws.status.textContent = e.message;
	}
	ws.render();
	// the button is gone: go on with the next step
	ws.content.querySelector('[data-cfg-action="download"]')?.focus();
}

function keep(ws, plan) {
	WS.keepFormat();
	ws.status.textContent = `The instance keeps the format of openLitfass ${plan.from}.`;
	ws.render();
	ws.content.querySelector('[data-cfg-action="update"]')?.focus();
}

function actions(ws, plan, kept) {
	const main = button(`Update to ${plan.to}`, () => update(ws, plan), `cfg-button${kept ? '' : ' cfg-primary'}`);
	main.dataset.cfgAction = 'update';
	if (kept) return [main];
	const stay = button(`Keep ${plan.from}`, () => keep(ws, plan));
	stay.dataset.cfgAction = 'keep';
	return [main, stay];
}

function migrationPanel(ws, plan) {
	const panel = el('section', { class: 'cfg-update', 'aria-labelledby': 'cfg-update-head' }, [
		el('h3', { id: 'cfg-update-head', text: `This instance uses the format of openLitfass ${plan.from}` }),
		el('p', {
			text: `openLitfass ${plan.to} does not start with it. The update changes the files in this browser only; they then need openLitfass ${plan.to} or newer.`,
		}),
	]);
	if (plan.themeMissing) {
		panel.append(
			el('p', {
				text: `${WS.THEME} is not loaded. If your instance has this file, add it first; otherwise its colours are not updated.`,
			}),
		);
	}
	panel.append(el('p', { class: 'cfg-actions' }, actions(ws, plan, WS.formatKept())), changeList(plan));
	return panel;
}

export { migrationPanel };
