/* openLitfass config: the Pages page (site/<name>.md and site/<name>.html).

   The editor of markdown-pages.js (assets/vendor/markdown-pages-editor/)
   with a preview rendered like a markdown-pages.js site. Without a loaded
   instance the page is a draft in localStorage that can be downloaded;
   with one, it edits site/<name>.md there and writes site/<name>.html. */
import { downloadBlob, downloadZip } from '../downloads.js';
import { BOUND_PREFIX, DRAFT_PREFIX, PAGES_PAGE } from '../drafts.js';
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { pageCheckText, pagesCheck, savePage } from './check.js';
import { instancePage, withoutHeadingIds } from './render.js';

const PAGE_TOOLBAR = ['bold', 'italic', 'heading', '|', 'link', 'list', 'numbered', 'quote', '|', 'rule'];

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
function setUpPages(box) {
	const draftKey = DRAFT_PREFIX + PAGES_PAGE;
	const boundKey = BOUND_PREFIX + PAGES_PAGE;
	let bound = null;
	let loading = false;
	let saveTimer = null;

	const bar = el('div', { class: 'cfg-import' });
	const nameInput = el('input', {
		id: 'cfg-page-name',
		type: 'text',
		autocomplete: 'off',
		spellcheck: 'false',
		placeholder: 'impressum',
	});
	const fileLabel = el('p', { class: 'cfg-hint' });
	const form = el('form', { class: 'cfg-page-form', novalidate: '' }, [
		el('label', { for: 'cfg-page-name', text: 'File name' }),
		nameInput,
		fileLabel,
	]);
	form.addEventListener('submit', (event) => event.preventDefault());
	const warnings = el('ul', { class: 'cfg-warnings', hidden: '' });
	const holder = el('div', { class: 'cfg-page-editor' });
	const status = el('span', { class: 'cfg-status', role: 'status' });
	const fileInput = el('input', { type: 'file', accept: '.md,.markdown,text/markdown,text/plain', hidden: '' });

	box.classList.add('cfg-pages');
	box.append(bar, form, warnings, holder);

	const editor = window.MarkdownPages.editor(holder, {
		toolbar: PAGE_TOOLBAR,
		mode: 'split',
		labels: { input: 'Markdown of the page' },
		onChange: () => changed(),
		afterRender: withoutHeadingIds,
	});

	const name = () => nameInput.value.trim();
	const target = () => (WS.pageName(name()) ? `${WS.PAGES_DIR + name()}.md` : null);

	function readDraft() {
		try {
			return JSON.parse(localStorage.getItem(draftKey) || 'null');
		} catch {
			return null;
		}
	}

	function writeDraft() {
		try {
			localStorage.setItem(draftKey, JSON.stringify({ name: nameInput.value, text: editor.getValue() }));
		} catch {}
	}

	function bind(path) {
		bound = path;
		try {
			localStorage.setItem(boundKey, path || '');
		} catch {}
	}

	function show(fileName, text) {
		loading = true;
		nameInput.value = fileName;
		editor.setValue(text);
		editor.markSaved();
		loading = false;
		update();
	}

	function update() {
		const problems = [];
		const path = target();
		if (!name()) problems.push('Give the page a file name, e.g. “impressum”.');
		else if (!path)
			problems.push(
				'“' +
					name() +
					'” cannot be the name of a page: use letters, digits, “-” and “_”, best in lower case; no spaces, slashes or umlauts.',
			);
		else if (bound && path !== bound && WS.has(path))
			problems.push(
				'“' +
					path +
					'” already exists in the loaded instance. Choose another file name; until then the changes are not saved there.',
			);
		warnings.textContent = '';
		problems.forEach((p) => warnings.appendChild(el('li', { text: p })));
		warnings.hidden = !problems.length;
		fileLabel.textContent = '';
		if (path) {
			fileLabel.append(
				'Files: ',
				el('code', { text: path }),
				' (the text) and ',
				el('code', { text: WS.htmlPath(path) }),
				' (the page of the site). Link it as ',
				el('code', { text: `${name()}.html` }),
				', for example as imprintUrl or privacyUrl.',
			);
		} else {
			fileLabel.append(
				'The page is saved as ',
				el('code', { text: `${WS.PAGES_DIR}<name>.md` }),
				' and ',
				el('code', { text: 'site/<name>.html' }),
				'.',
			);
		}
	}

	function save() {
		clearTimeout(saveTimer);
		saveTimer = null;
		const path = target();
		if (!bound || !path) return;
		if (path !== bound) {
			if (WS.has(path)) return;
			WS.move(bound, path);
			if (!WS.has(WS.htmlPath(path))) WS.move(WS.htmlPath(bound), WS.htmlPath(path));
			bind(path);
		}
		report(savePage(bound, editor.getValue()));
	}

	function report(promise) {
		return promise.catch((error) => {
			status.textContent = error.message;
		});
	}

	function changed() {
		if (loading) return;
		update();
		if (!bound) {
			writeDraft();
			return;
		}
		clearTimeout(saveTimer);
		saveTimer = setTimeout(save, 300);
	}
	nameInput.addEventListener('input', changed);
	window.addEventListener('pagehide', () => {
		if (saveTimer) save();
	});

	function open(path) {
		bind(path);
		show(path.slice(WS.PAGES_DIR.length).replace(/\.md$/i, ''), WS.text(path) || '');
	}

	function openDraft() {
		bind(null);
		const draft = readDraft();
		show(
			draft && typeof draft.name === 'string' ? draft.name : '',
			draft && typeof draft.text === 'string' ? draft.text : '',
		);
	}

	function addToInstance() {
		const path = target();
		if (!path) {
			status.textContent = 'Give the page a valid file name first.';
			nameInput.focus();
			return;
		}
		const html = WS.htmlPath(path);
		const existing = [path, html].filter((p) => WS.has(p));
		if (
			existing.length &&
			!window.confirm(
				existing.join(' and ') +
					' already ' +
					(existing.length === 1 ? 'exists' : 'exist') +
					' in the loaded instance. Replace ' +
					(existing.length === 1 ? 'it' : 'them') +
					'?',
			)
		)
			return;
		bind(path);
		report(savePage(path, editor.getValue()));
		try {
			localStorage.removeItem(draftKey);
		} catch {}
		status.textContent = `Added ${path} and ${html} to the loaded instance.`;
		update();
		renderBar();
	}

	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	function renderBar() {
		bar.textContent = '';
		if (!WS.active()) {
			bar.append(
				button('Import a Markdown file…', () => fileInput.click()),
				' or write a new page. Your text is kept in this browser until you start over. To edit the pages of your instance, ',
				el('a', { href: '.', text: 'load your instance on the start page' }),
				'.',
			);
			return;
		}
		const select = el(
			'select',
			{ 'aria-label': 'Page in the loaded instance' },
			[el('option', { value: '', text: '(a new page)' })].concat(
				WS.pages().map((p) => el('option', { value: p, text: p.slice(WS.PAGES_DIR.length) })),
			),
		);
		select.value = bound || '';
		select.addEventListener('change', () => {
			if (saveTimer) save();
			if (select.value) open(select.value);
			else openDraft();
			renderBar();
		});
		bar.appendChild(
			el('label', { class: 'cfg-bar-label' }, [`Instance “${WS.instanceName()}”, page in ${WS.PAGES_DIR}: `, select]),
		);
		const list = pagesCheck();
		if (list.length) {
			bar.appendChild(
				el('span', { class: 'cfg-bar-note' }, [
					' When the instance was loaded: ' +
						list.map((p) => `${WS.htmlPath(p.path)} ${pageCheckText(p)}`).join(' ') +
						' ',
					button(
						'Write the HTML anew',
						() => {
							if (
								!window.confirm(
									'Write ' +
										list.map((p) => WS.htmlPath(p.path)).join(', ') +
										' anew from the Markdown? Changes made to ' +
										(list.length === 1 ? 'it' : 'them') +
										' by hand are lost.',
								)
							)
								return;
							report(
								Promise.all(list.map((p) => savePage(p.path, WS.text(p.path) || ''))).then(() => {
									status.textContent = `Wrote ${list.map((p) => WS.htmlPath(p.path)).join(', ')} anew.`;
								}),
							);
						},
						'cfg-link',
					),
					' ',
				]),
			);
		}
		if (bound) {
			bar.appendChild(el('span', { class: 'cfg-bar-note', text: ' Changes are saved to the loaded instance. ' }));
			bar.appendChild(
				button(
					'Remove from the instance',
					() => {
						const files = [bound, WS.htmlPath(bound)].filter((p) => WS.has(p));
						if (
							!window.confirm(`Remove ${files.join(' and ')} from the loaded instance? The text stays in the editor.`)
						)
							return;
						clearTimeout(saveTimer);
						saveTimer = null;
						files.forEach((p) => WS.remove(p));
						status.textContent = `Removed ${files.join(' and ')} from the loaded instance.`;
						bind(null);
						writeDraft();
						renderBar();
					},
					'cfg-link cfg-danger',
				),
			);
		} else {
			bar.append(' ', button('Add to the instance', addToInstance));
		}
		bar.append(
			' ',
			button('Download all (ZIP)', () => {
				if (saveTimer) save();
				downloadZip(status);
			}),
			' ',
			el('a', { href: '.', text: 'Overview' }),
		);
	}

	fileInput.addEventListener('change', () => {
		const file = fileInput.files[0];
		fileInput.value = '';
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const text = String(reader.result).replace(/^﻿/, '');
			if (!bound) nameInput.value = file.name.replace(/\.(md|markdown|txt)$/i, '');
			editor.setValue(text);
			status.textContent = `Loaded ${file.name}.${bound ? ` It replaces ${bound} in the loaded instance.` : ''}`;
		};
		reader.readAsText(file);
	});

	box.appendChild(
		el('div', { class: 'cfg-actions' }, [
			button(
				'Download HTML',
				() => {
					const file = `${name() || 'page'}.html`;
					report(
						instancePage(editor.getValue()).then((html) => {
							downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), file);
							status.textContent = `Downloaded ${file}; put it into site/ of your instance.`;
						}),
					);
				},
				'cfg-button cfg-primary',
			),
			button('Download Markdown', () => {
				editor.download(name() || 'page');
				status.textContent = `Downloaded ${name() || 'page'}.md; keep it next to the HTML in site/ to edit the page again.`;
			}),
			button('Import a file…', () => fileInput.click()),
			button('Start over', () => {
				const wasBound = bound;
				if (!window.confirm(`Clear the page?${wasBound ? ` ${wasBound} in the loaded instance stays as it is.` : ''}`))
					return;
				if (saveTimer) save();
				try {
					localStorage.removeItem(draftKey);
				} catch {}
				bind(null);
				show('', '');
				status.textContent = `The page was cleared.${wasBound ? ` ${wasBound} in the loaded instance is unchanged.` : ''}`;
				renderBar();
			}),
			status,
			fileInput,
		]),
	);

	const requested = new URLSearchParams(window.location.search).get('file');
	let stored = null;
	try {
		stored = localStorage.getItem(boundKey);
	} catch {}
	const start = WS.active()
		? [requested, requested === null ? stored : null].find((p) => p && WS.isPage(p) && WS.has(p))
		: null;
	if (start) open(start);
	else openDraft();
	renderBar();
	WS.onChange(renderBar);
}

export { setUpPages };
