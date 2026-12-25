/* openLitfass config: the start page: what a migration of the loaded
   instance changes, shown before the button that carries it out. */
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { changesByPath } from './loadreport.js';

/* the changes of one version, file by file */
function stepNodes(step, withHeading) {
	const nodes = withHeading ? [el('h4', { text: `Version ${step.version}` })] : [];
	const byPath = changesByPath(step.changes);
	Object.keys(byPath).forEach((path) => {
		nodes.push(
			el('p', {}, [el('code', { text: path })]),
			el(
				'ul',
				{},
				byPath[path].map((text) => el('li', { text: text })),
			),
		);
	});
	return nodes;
}

/* what to know before migrating */
function notes(plan) {
	const items = [
		el('li', {
			text: `The migrated instance needs openLitfass ${plan.to} or newer. Update the image before you put the files into the instance; older versions do not work with them.`,
		}),
	];
	if (plan.themeMissing) {
		items.push(
			el('li', {
				text: `${WS.THEME} is not loaded. If your instance has this file, load it first (the instance folder or the file itself); otherwise its colours are not migrated.`,
			}),
		);
	}
	return el('ul', { class: 'cfg-warnings' }, items);
}

function migrate(ws, plan) {
	try {
		const changed = WS.migrate();
		ws.status.textContent = `Migrated to ${plan.to}. Changed: ${changed.join(', ')}. Download the ZIP and put the files into your instance.`;
	} catch (e) {
		ws.status.textContent = e.message;
	}
	ws.render();
	// the button is gone: go on with the next step
	const next = ws.content.querySelector('[data-cfg-download]');
	if (next) next.focus();
}

function migrationPanel(ws, plan) {
	const panel = el('section', { class: 'cfg-migration', 'aria-labelledby': 'cfg-migration-head' }, [
		el('h3', { id: 'cfg-migration-head', text: `Migrate this instance to openLitfass ${plan.to}` }),
		el('p', {
			text: `It has the format of version ${plan.from}. openLitfass ${plan.to} and later do not start with it until it is migrated. These changes are made in this browser only:`,
		}),
	]);
	plan.steps.forEach((step) => {
		panel.append(...stepNodes(step, plan.steps.length > 1));
	});
	panel.append(
		el('p', {}, [
			'Finally, ',
			el('code', { text: 'schemaVersion' }),
			' in ',
			el('code', { text: 'instance.json' }),
			` is set to “${plan.to}”.`,
		]),
		notes(plan),
		el('p', { class: 'cfg-actions' }, [
			button(`Migrate to ${plan.to}`, () => migrate(ws, plan), 'cfg-button cfg-primary'),
		]),
	);
	return panel;
}

export { migrationPanel };
