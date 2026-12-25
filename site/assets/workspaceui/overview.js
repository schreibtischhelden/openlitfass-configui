/* openLitfass config: the start page: without an instance the ways to load
   one; with one its overview: name, a waiting update, what needs
   attention, what can be done with it and its files. */
import { downloadZip } from '../downloads.js';
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { fileTable } from './filetable.js';
import { loadRepo } from './loading.js';
import { migrationPanel } from './migrationpanel.js';
import { problemNodes } from './problemlist.js';
import { askUnload } from './unload.js';

/* a button the focus returns to after the page was built again */
function action(name, text, onclick, cls) {
	const node = button(text, onclick, cls);
	node.dataset.cfgAction = name;
	return node;
}

/* without an instance: the ways to load one */
function loadNodes(ws) {
	return [
		el('h2', { text: 'Load your instance' }),
		el('p', { class: 'cfg-actions' }, [
			action('folder', 'Load the instance folder…', () => ws.folderInput.click(), 'cfg-button cfg-primary'),
			action('load', 'Load files or a ZIP…', () => ws.filesInput.click()),
			action('repo', 'Load from a git repository…', ws.repo.open),
			el('span', { class: 'cfg-muted', text: 'or drop them here.' }),
		]),
		ws.repo.form,
	];
}

function head(paths, origin) {
	const schema = WS.schemaVersion();
	const count = `${paths.length}${paths.length === 1 ? ' file' : ' files'} loaded in this browser`;
	const nodes = [
		el('h2', { tabindex: '-1', text: WS.instanceName() }),
		el('p', { class: 'cfg-muted', text: schema ? `${count} · schema ${schema}` : count }),
	];
	if (origin) {
		nodes.push(
			el('p', { class: 'cfg-muted' }, ['From ', el('a', { href: origin.url, rel: 'noopener', text: origin.label })]),
		);
	}
	return nodes;
}

/* download, add and unload; the download is the main action unless an
   update is offered */
function instanceActions(ws, origin, offered) {
	const download = action(
		'download',
		'Download all (ZIP)',
		() => downloadZip(ws.status),
		`cfg-button${offered ? '' : ' cfg-primary'}`,
	);
	const nodes = [download, action('add', 'Add files…', () => ws.filesInput.click())];
	if (origin) {
		nodes.push(
			action('reload', 'Load again from the repository', () => loadRepo(ws, origin.preset, origin.url, origin.ref)),
		);
	}
	nodes.push(action('unload', 'Unload instance…', (event) => askUnload(ws, event.currentTarget)));
	return el('p', { class: 'cfg-actions' }, nodes);
}

function instanceNodes(ws) {
	const paths = WS.paths();
	const origin = WS.origin();
	const plan = WS.migration();
	const nodes = head(paths, origin);
	if (plan) nodes.push(migrationPanel(ws, plan));
	return nodes.concat(
		problemNodes(ws, !!plan),
		instanceActions(ws, origin, !!plan && !WS.formatKept()),
		fileTable(ws, paths),
	);
}

/* puts the focus back where it was, if the page was built again under it */
function restoreFocus(content, name) {
	const selectors = [`[data-cfg-action="${CSS.escape(name)}"]`, 'h2[tabindex]', 'button'];
	const next = selectors.map((selector) => content.querySelector(selector)).find(Boolean);
	next?.focus();
}

function render(ws) {
	const active = /** @type {HTMLElement | null} */ (document.activeElement);
	const focused = ws.content.contains(active) ? active : null;
	ws.content.textContent = '';
	ws.box.classList.toggle('cfg-loaded', WS.active());
	ws.content.append(...(WS.active() ? instanceNodes(ws) : loadNodes(ws)));
	if (focused) restoreFocus(ws.content, focused.dataset.cfgAction || '');
}

export { render };
