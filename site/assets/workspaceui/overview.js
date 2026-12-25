/* openLitfass config: the start page: the loaded instance: what can be
   done with it, what needs attention and its files. */
import { downloadZip } from '../downloads.js';
import { button, el } from '../elements.js';
import { pageCheckText, pagesCheck } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { editLink } from './editlinks.js';
import { forgetBindings, loadRepo } from './loading.js';
import { migrationPanel } from './migrationpanel.js';

/* the ways to load an instance */
function loadActions(ws) {
	return el('p', { class: 'cfg-actions' }, [
		button('Load the instance folder…', () => ws.folderInput.click(), `cfg-button${WS.active() ? '' : ' cfg-primary'}`),
		button('Load files or a ZIP…', () => ws.filesInput.click()),
		button('Load from a git repository…', ws.repo.open),
		el('span', { class: 'cfg-muted', text: 'or drop them here.' }),
	]);
}

function head(paths, origin) {
	return el(
		'p',
		{ class: 'cfg-workspace-head' },
		[
			el('strong', { text: `Loaded: “${WS.instanceName()}”` }),
			` – ${paths.length}${paths.length === 1 ? ' file' : ' files'}`,
		].concat(origin ? [', from ', el('a', { href: origin.url, rel: 'noopener', text: origin.label }), '. '] : ['. ']),
	);
}

function unload(ws) {
	if (
		!window.confirm(
			'Remove the loaded instance from this browser? Changes that you have not downloaded are lost. Your files on disk are not touched.',
		)
	)
		return;
	WS.clear();
	forgetBindings(ws);
	ws.status.textContent = 'The instance was removed from this browser.';
	ws.render();
}

/* download, load again and unload; the download is the main action unless
   a migration waits */
function instanceActions(ws, origin, migration) {
	const download = button(
		'Download all (ZIP)',
		() => downloadZip(ws.status),
		`cfg-button${migration ? '' : ' cfg-primary'}`,
	);
	download.setAttribute('data-cfg-download', '');
	return el('p', { class: 'cfg-actions' }, [
		download,
		origin ? button('Load again from the repository', () => loadRepo(ws, origin.preset, origin.url, origin.ref)) : '',
		button('Unload', () => unload(ws)),
	]);
}

/* what the core would refuse and what the HTML pages differ in */
function problemNodes(ws) {
	const problems = WS.check({ presets: ws.corePresets }).concat(
		pagesCheck().map((p) => ({ path: WS.htmlPath(p.path), text: pageCheckText(p) })),
	);
	if (!problems.length) {
		return [
			el('p', {
				class: 'cfg-ok',
				text: 'Nothing found that openLitfass would refuse, and the categories and places used by the sources and inbox events all exist.',
			}),
		];
	}
	return [
		el('p', {
			class: 'cfg-problems-head',
			text: `${problems.length + (problems.length === 1 ? ' thing needs' : ' things need')} your attention:`,
		}),
		el(
			'ul',
			{ class: 'cfg-warnings' },
			problems.map((pr) => {
				const link = editLink(pr.path);
				return el('li', {}, [
					link && WS.has(pr.path) ? el('a', { href: link, text: pr.path }) : el('code', { text: pr.path }),
					` ${pr.text}`,
				]);
			}),
		),
	];
}

function fileRow(ws, path) {
	const link = editLink(path);
	const remove = () => {
		if (!window.confirm(`Remove ${path} from the loaded instance?`)) return;
		WS.remove(path);
		ws.render();
	};
	return el('tr', {}, [
		el('td', {}, [link ? el('a', { href: link, text: path }) : el('code', { text: path })]),
		el('td', { class: 'cfg-row-actions' }, [button('Remove', remove, 'cfg-link cfg-danger')]),
	]);
}

function fileTable(ws, paths) {
	return el('div', { class: 'cfg-list' }, [
		el('table', {}, [
			el('thead', {}, [el('tr', {}, [el('th', { scope: 'col', text: 'File' }), el('th', { scope: 'col', text: '' })])]),
			el(
				'tbody',
				{},
				paths.map((path) => fileRow(ws, path)),
			),
		]),
	]);
}

function render(ws) {
	ws.content.textContent = '';
	ws.content.append(loadActions(ws), ws.repo.form);
	if (!WS.active()) return;
	const paths = WS.paths();
	const origin = WS.origin();
	ws.content.appendChild(head(paths, origin));
	const migration = WS.migration();
	if (migration) ws.content.appendChild(migrationPanel(ws, migration));
	ws.content.append(instanceActions(ws, origin, migration), ...problemNodes(ws), fileTable(ws, paths));
}

export { render };
