/* openLitfass config: the Pages page (site/<name>.md and site/<name>.html).

   The editor of markdown-pages.js (assets/vendor/markdown-pages-editor/)
   with a preview rendered like a markdown-pages.js site. Without a loaded
   instance the page is a draft in localStorage that can be downloaded;
   with one, it edits site/<name>.md there and writes site/<name>.html. */
import { downloadBlob } from '../downloads.js';
import { binding, PAGES_PAGE } from '../drafts.js';
import { el } from '../elements.js';
import { resultBar } from '../resultbar.js';
import * as WS from '../workspace.js';
import { renderBar } from './bar.js';
import { changed, flush, nameOf, open, openDraft, report } from './pagedoc.js';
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

/* puts the result bar at the end of the page */
function attachBar(box, pg) {
	const mount = el('div');
	box.append(mount);
	pg.result = resultBar(mount, {
		download: () => downloadHtml(pg),
		downloadLabel: 'Download HTML',
		actions: [['Download Markdown', () => downloadMarkdown(pg)]],
	});
	pg.status = pg.result.message;
	pg.result.element.after(pg.fileInput);
}

/* the parts of the page and the state of the page being written */
function pageOf(box) {
	const pg = {
		bound: null,
		loading: false,
		saveTimer: null,
		editor: null,
		bar: el('div', { class: 'cfg-import' }),
		/* what was just removed, shown with "Undo" */
		notice: null,
		nameInput: el('input', {
			id: 'cfg-page-name',
			type: 'text',
			autocomplete: 'off',
			spellcheck: 'false',
			placeholder: 'impressum',
		}),
		fileLabel: el('p', { class: 'cfg-hint' }),
		/* the bar and its message line, set by attachBar */
		result: null,
		status: null,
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
	box.append(pg.bar, form, holder);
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
	attachBar(box, pg);
	const start = startPage();
	if (start) open(pg, start);
	else openDraft(pg);
	renderBar(pg);
	WS.onChange(() => renderBar(pg));
}

export { setUpPages };
