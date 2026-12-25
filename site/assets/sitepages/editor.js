/* openLitfass config: the Pages page (site/<name>.md and site/<name>.html).

   The editor of markdown-pages.js (assets/vendor/markdown-pages-editor/)
   with a preview rendered like a markdown-pages.js site. Without a loaded
   instance the page is a draft in localStorage that can be downloaded;
   with one, it edits site/<name>.md there and writes site/<name>.html. */
import { downloadBlob } from '../downloads.js';
import { binding, PAGES_PAGE } from '../drafts.js';
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { renderBar } from './bar.js';
import { bind, changed, dropDraft, flush, nameOf, open, openDraft, report, show } from './pagedoc.js';
import { instancePage, withoutHeadingIds } from './render.js';

const PAGE_TOOLBAR = ['bold', 'italic', 'heading', '|', 'link', 'list', 'numbered', 'quote', '|', 'rule'];

function downloadHtml(pg) {
	const file = `${nameOf(pg) || 'page'}.html`;
	report(
		pg,
		instancePage(pg.editor.getValue()).then((html) => {
			downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), file);
			pg.status.textContent = `Downloaded ${file}; put it into site/ of your instance.`;
		}),
	);
}

function downloadMarkdown(pg) {
	pg.editor.download(nameOf(pg) || 'page');
	pg.status.textContent = `Downloaded ${nameOf(pg) || 'page'}.md; keep it next to the HTML in site/ to edit the page again.`;
}

function startOver(pg) {
	const wasBound = pg.bound;
	if (!window.confirm(`Clear the page?${wasBound ? ` ${wasBound} in the loaded instance stays as it is.` : ''}`))
		return;
	flush(pg);
	dropDraft();
	bind(pg, null);
	show(pg, '', '');
	pg.status.textContent = `The page was cleared.${wasBound ? ` ${wasBound} in the loaded instance is unchanged.` : ''}`;
	renderBar(pg);
}

/* puts a chosen Markdown file into the editor */
function importFile(pg) {
	const file = pg.fileInput.files[0];
	pg.fileInput.value = '';
	if (!file) return;
	const reader = new FileReader();
	reader.onload = () => {
		const text = String(reader.result).replace(/^\uFEFF/, '');
		if (!pg.bound) pg.nameInput.value = file.name.replace(/\.(md|markdown|txt)$/i, '');
		pg.editor.setValue(text);
		pg.status.textContent = `Loaded ${file.name}.${pg.bound ? ` It replaces ${pg.bound} in the loaded instance.` : ''}`;
	};
	reader.readAsText(file);
}

function actions(pg) {
	return el('div', { class: 'cfg-actions' }, [
		button('Download HTML', () => downloadHtml(pg), 'cfg-button cfg-primary'),
		button('Download Markdown', () => downloadMarkdown(pg)),
		button('Import a file…', () => pg.fileInput.click()),
		button('Start over', () => startOver(pg)),
		pg.status,
		pg.fileInput,
	]);
}

/* the parts of the page and the state of the page being written */
function pageOf(box) {
	const pg = {
		bound: null,
		loading: false,
		saveTimer: null,
		editor: null,
		bar: el('div', { class: 'cfg-import' }),
		nameInput: el('input', {
			id: 'cfg-page-name',
			type: 'text',
			autocomplete: 'off',
			spellcheck: 'false',
			placeholder: 'impressum',
		}),
		fileLabel: el('p', { class: 'cfg-hint' }),
		warnings: el('ul', { class: 'cfg-warnings', hidden: '' }),
		status: el('span', { class: 'cfg-status', role: 'status' }),
		fileInput: el('input', { type: 'file', accept: '.md,.markdown,text/markdown,text/plain', hidden: '' }),
	};
	const form = el('form', { class: 'cfg-page-form', novalidate: '' }, [
		el('label', { for: 'cfg-page-name', text: 'File name' }),
		pg.nameInput,
		pg.fileLabel,
	]);
	form.addEventListener('submit', (event) => event.preventDefault());
	const holder = el('div', { class: 'cfg-page-editor' });
	box.classList.add('cfg-pages');
	box.append(pg.bar, form, pg.warnings, holder);
	pg.editor = window.MarkdownPages.editor(holder, {
		toolbar: PAGE_TOOLBAR,
		mode: 'split',
		labels: { input: 'Markdown of the page' },
		onChange: () => changed(pg),
		afterRender: withoutHeadingIds,
	});
	return pg;
}

/* the page of the instance to open: the one the address names, else the
   one edited last */
function startPage() {
	if (!WS.active()) return null;
	const requested = new URLSearchParams(window.location.search).get('file');
	return [requested, requested === null ? binding(PAGES_PAGE) : null].find((p) => p && WS.isPage(p) && WS.has(p));
}

function setUpPages(box) {
	const pg = pageOf(box);
	pg.nameInput.addEventListener('input', () => changed(pg));
	window.addEventListener('pagehide', () => flush(pg));
	pg.fileInput.addEventListener('change', () => importFile(pg));
	box.appendChild(actions(pg));
	const start = startPage();
	if (start) open(pg, start);
	else openDraft(pg);
	renderBar(pg);
	WS.onChange(() => renderBar(pg));
}

export { setUpPages };
