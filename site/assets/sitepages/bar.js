/* openLitfass config: the Pages page: the bar above the editor: the page
   of the loaded instance being edited and what can be done with it. */
import { downloadZip } from '../downloads.js';
import { button, el } from '../elements.js';
import { actionButton, focusAction, noticeNode } from '../notice.js';
import * as WS from '../workspace.js';
import { pageCheckText, pagesCheck, savePage } from './check.js';
import {
	bind,
	cancelSave,
	dropDraft,
	flush,
	open,
	openDraft,
	report,
	show,
	target,
	update,
	writeDraft,
} from './pagedoc.js';
import { replaceQuestion } from './pagenames.js';

function addToInstance(pg) {
	const path = target(pg);
	if (!path) {
		pg.status.textContent = 'Give the page a valid file name first.';
		pg.nameInput.focus();
		return;
	}
	const html = WS.htmlPath(path);
	const existing = [path, html].filter((p) => WS.has(p));
	if (existing.length && !window.confirm(replaceQuestion(existing))) return;
	bind(pg, path);
	report(pg, savePage(path, pg.editor.getValue()));
	dropDraft();
	pg.status.textContent = `Added ${path} and ${html} to the loaded instance.`;
	update(pg);
	renderBar(pg);
}

function removeFromInstance(pg) {
	const path = pg.bound;
	const files = [path, WS.htmlPath(path)].filter((p) => WS.has(p));
	cancelSave(pg);
	const undo = WS.removeWithUndo(files);
	bind(pg, null);
	writeDraft(pg);
	pg.notice = {
		text: `Removed ${files.join(' and ')} from the instance.`,
		undo: () => {
			if (undo().length) {
				pg.status.textContent = 'A page of this name exists again in the instance; it was not replaced.';
				return;
			}
			pg.notice = null;
			dropDraft();
			open(pg, path);
			pg.status.textContent = `${files.join(' and ')} are back in the instance.`;
			renderBar(pg);
			focusAction(pg.bar, 'remove');
		},
	};
	pg.status.textContent = pg.notice.text;
	renderBar(pg);
	focusAction(pg.bar, 'undo');
}

/* writes the HTML of the pages anew that differed from their Markdown
   when the instance was loaded */
function writeHtmlAnew(pg, list) {
	const files = list.map((p) => WS.htmlPath(p.path)).join(', ');
	if (
		!window.confirm(
			`Write ${files} anew from the Markdown? Changes made to ${list.length === 1 ? 'it' : 'them'} by hand are lost.`,
		)
	)
		return;
	report(
		pg,
		Promise.all(list.map((p) => savePage(p.path, WS.text(p.path) || ''))).then(() => {
			pg.status.textContent = `Wrote ${files} anew.`;
		}),
	);
}

/* the pages of the instance, to choose the one to edit */
function pageSelect(pg) {
	const select = el(
		'select',
		{ 'aria-label': 'Page in the loaded instance' },
		[el('option', { value: '', text: '(a new page)' })].concat(
			WS.pages().map((p) => el('option', { value: p, text: p.slice(WS.PAGES_DIR.length) })),
		),
	);
	select.value = pg.bound || '';
	select.addEventListener('change', () => {
		flush(pg);
		if (select.value) open(pg, select.value);
		else openDraft(pg);
		renderBar(pg);
	});
	return el('label', { class: 'cfg-bar-label' }, [
		`Instance “${WS.instanceName()}”, page in ${WS.PAGES_DIR}: `,
		select,
	]);
}

/* what the check of the HTML pages found when the instance was loaded */
function checkNote(pg, list) {
	return el('span', { class: 'cfg-bar-note' }, [
		` When the instance was loaded: ${list.map((p) => `${WS.htmlPath(p.path)} ${pageCheckText(p)}`).join(' ')} `,
		button('Write the HTML anew', () => writeHtmlAnew(pg, list), 'cfg-link'),
		' ',
	]);
}

function withoutInstance(pg) {
	pg.bar.append(
		button('Import a Markdown file…', () => pg.fileInput.click()),
		' or write a new page. Your text is kept in this browser until you start over. To edit the pages of your instance, ',
		el('a', { href: '.', text: 'load your instance on the start page' }),
		'.',
	);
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

const startOverButton = (pg) => button('Start over', () => startOver(pg));

function renderBar(pg) {
	pg.bar.textContent = '';
	if (pg.notice) pg.bar.append(noticeNode(pg.notice));
	if (!WS.active()) {
		withoutInstance(pg);
		pg.bar.append(' ', startOverButton(pg));
		return;
	}
	pg.bar.appendChild(pageSelect(pg));
	const list = pagesCheck();
	if (list.length) pg.bar.appendChild(checkNote(pg, list));
	if (pg.bound) {
		pg.bar.append(
			el('span', { class: 'cfg-bar-note', text: ' Changes are saved to the loaded instance. ' }),
			actionButton(
				'remove',
				`Remove ${pg.bound.slice(WS.PAGES_DIR.length)} from the instance`,
				() => removeFromInstance(pg),
				'cfg-link cfg-danger',
			),
		);
	} else {
		pg.bar.append(
			' ',
			button('Add to the instance', () => addToInstance(pg)),
		);
	}
	pg.bar.append(
		' ',
		button('Import a Markdown file…', () => pg.fileInput.click()),
		' ',
		startOverButton(pg),
		' ',
		button('Download all (ZIP)', () => {
			flush(pg);
			downloadZip(pg.status);
		}),
		' ',
		el('a', { href: '.', text: 'Overview' }),
	);
}

export { renderBar };
