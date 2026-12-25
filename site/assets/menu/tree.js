/* openLitfass config: the loaded files as a tree in the menu. The renderer
   writes the menu; this adds to its entries while an instance is loaded and
   takes it back when it is unloaded. What is shown comes from
   treemodel.js. */
import { loadPresets } from '../corepresets.js';
import { el } from '../elements.js';
import * as WS from '../workspace.js';
import { instanceProblems } from '../workspaceui/problemlist.js';
import { buildTree, FOLDER_PAGES, requestedPath } from './treemodel.js';

const ADD = { source: 'Add a source', inbox: 'Add an event' };
const GROUP = { source: 'Sources', inbox: 'Single events' };

/* a sign with its words for screen readers */
function sign(cls, shown, words) {
	return el('span', { class: cls }, [
		el('span', { 'aria-hidden': 'true', text: shown }),
		el('span', { class: 'visually-hidden', text: words }),
	]);
}

function marks(state) {
	const nodes = [];
	if (state.problems) {
		const n = state.problems;
		nodes.push(sign('cfg-mark cfg-mark-problem', `⚠ ${n}`, `, ${n} ${n === 1 ? 'problem' : 'problems'}`));
	}
	if (state.changed) nodes.push(el('span', { class: 'cfg-mark cfg-mark-changed', text: ' changed' }));
	return nodes;
}

/* detail: a second line below the name */
function link(href, text, current, extra = [], detail = '') {
	const name = el('span', { class: 'cfg-entry-name', text: text });
	// the space keeps both apart in the accessible name of the link
	if (detail) name.append(' ', el('span', { class: 'cfg-entry-detail', text: detail }));
	const node = el('a', { href: href }, [name, ...extra]);
	if (current) node.setAttribute('aria-current', 'page');
	return node;
}

/* the entry of a file of a folder */
const fileEntry = (item) =>
	el('li', {}, [link(item.href, item.label || item.name, item.current, marks(item), item.label ? item.name : '')]);

/* "Sources" or "Single events" as a list that opens and closes */
function folderEntry(page, model, open) {
	const summary = el('summary', {}, [
		el('span', { class: 'cfg-entry-name', text: GROUP[page] }),
		el('span', { class: 'cfg-count', text: ` ${model.count}` }),
		...marks({ problems: model.problems }),
	]);
	const list = el(
		'ul',
		{},
		model.items.map(fileEntry).concat(el('li', {}, [link(model.add.href, ADD[page], model.add.current)])),
	);
	const details = el('details', { class: 'cfg-tree' }, [summary, list]);
	details.open = open;
	return details;
}

/* the entry of the renderer for a page, found once */
function entryOf(entries, header, page) {
	if (entries.has(page)) return entries.get(page);
	const anchor = [...header.querySelectorAll('nav a')].find(
		(a) => new URL(a.getAttribute('href'), location.href).searchParams.get('page') === page,
	);
	const entry = anchor
		? { li: anchor.parentElement, anchor: anchor, current: anchor.getAttribute('aria-current') }
		: null;
	if (entry) entries.set(page, entry);
	return entry;
}

function markEntry(entry, state) {
	entry.anchor.querySelectorAll('.cfg-mark').forEach((node) => node.remove());
	if (!state) return;
	if (!state.loaded && !state.changed) {
		entry.anchor.append(el('span', { class: 'cfg-mark cfg-mark-missing', text: ' not loaded' }));
	} else if (!state.changed && !state.problems) {
		entry.anchor.append(sign('cfg-mark cfg-mark-loaded', '✓', ', loaded'));
	}
	entry.anchor.append(...marks(state));
}

/* the name, size and format of the loaded instance above the menu */
function headNode(head) {
	const count = `${head.files} ${head.files === 1 ? 'file' : 'files'}`;
	return el('p', { class: 'cfg-menu-head' }, [
		el('strong', { text: head.name }),
		el('span', { text: `${count} · schema ${head.schema}` }),
	]);
}

function overviewMark(header, total) {
	const anchor = header.querySelector('nav a[href="."]');
	if (!anchor) return;
	anchor.querySelectorAll('.cfg-mark').forEach((node) => node.remove());
	if (total) anchor.append(...marks({ problems: total }));
}

/* puts the menu back as the renderer wrote it */
function plain(header, entries) {
	header.querySelector('.cfg-menu-head')?.remove();
	overviewMark(header, 0);
	entries.forEach((entry) => {
		markEntry(entry, null);
		if (entry.li.firstElementChild !== entry.anchor) entry.li.replaceChildren(entry.anchor);
		if (entry.current) entry.anchor.setAttribute('aria-current', entry.current);
	});
}

function model(presets) {
	const params = new URLSearchParams(location.search);
	const page = params.get('page') || '';
	const folder = FOLDER_PAGES[page];
	const paths = WS.paths();
	const labels = Object.fromEntries(
		paths
			.filter((path) => path.startsWith(FOLDER_PAGES.source))
			.map((path) => [path, WS.get(path)?.label])
			.filter(([, label]) => typeof label === 'string' && label.trim()),
	);
	return buildTree({
		labels: labels,
		name: WS.instanceName(),
		schema: WS.schema().label,
		paths: paths,
		changed: new Set(paths.filter(WS.changed)),
		problems: instanceProblems(presets),
		page: page,
		file: folder ? requestedPath(folder, params.get('file')) : null,
	});
}

/* what the menu holds after a rebuild: open lists stay open, focus stays */
function fill(tree, shown) {
	const { header, entries } = tree;
	const active = /** @type {HTMLElement | null} */ (document.activeElement);
	const focused = active && header.contains(active) ? active.getAttribute('href') || active.tagName : '';
	const focusedIn = active?.closest('li.cfg-folder')?.getAttribute('data-cfg-page');
	header.querySelector('.cfg-menu-head')?.remove();
	header.querySelector('nav')?.before(headNode(shown.head));
	overviewMark(header, shown.total);
	Object.keys(shown.groups).forEach((page) => {
		const entry = entryOf(entries, header, page);
		if (!entry) return;
		const before = entry.li.querySelector('details');
		const node = folderEntry(page, shown.groups[page], before ? before.open : shown.groups[page].open);
		entry.li.className = 'cfg-folder';
		entry.li.dataset.cfgPage = page;
		entry.li.replaceChildren(node);
		if (focused && focusedIn === page) {
			const again = focused === 'SUMMARY' ? 'summary' : `a[href="${CSS.escape(focused)}"]`;
			/** @type {HTMLElement | null} */ (node.querySelector(again))?.focus();
		}
	});
	Object.keys(shown.entries).forEach((page) => {
		const entry = entryOf(entries, header, page);
		if (entry) markEntry(entry, shown.entries[page]);
	});
}

function render(tree) {
	if (!WS.active()) {
		tree.shown = '';
		plain(tree.header, tree.entries);
		return;
	}
	const shown = model(tree.presets);
	const key = JSON.stringify(shown);
	if (key === tree.shown) return;
	tree.shown = key;
	fill(tree, shown);
}

/* adds the tree to the rendered sidebar and keeps it up to date */
function setUpTree(header) {
	const tree = { header: header, entries: new Map(), presets: null, shown: '', timer: 0 };
	// once after the changes of one go, not on every keystroke
	const later = () => {
		clearTimeout(tree.timer);
		tree.timer = window.setTimeout(() => render(tree), 150);
	};
	WS.onChange(later);
	document.addEventListener('cfg:bound', later);
	render(tree);
	loadPresets().then((list) => {
		if (!list.length) return;
		tree.presets = Object.fromEntries(list.map((preset) => [preset.name, preset]));
		later();
	});
}

export { setUpTree };
