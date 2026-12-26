/* openLitfass config: the Pages page: the page being written: its name
   and text, the file of the loaded instance it edits, and saving it there
   or as a draft. `pg` is the state setUpPages (editor.js) builds. */
import { forgetDraft, keepBinding, keepDraft, PAGES_PAGE, readDraft } from '../drafts.js';
import { el } from '../elements.js';
import { fileState } from '../resulttext.js';
import * as WS from '../workspace.js';
import { savePage } from './check.js';
import { pageNameProblems } from './pagenames.js';

const SAVE_DELAY = 300;

const nameOf = (pg) => pg.nameInput.value.trim();

/* the file of the page's name, null if the name is no name of a page */
function target(pg) {
	const name = nameOf(pg);
	return WS.pageName(name) ? `${WS.PAGES_DIR + name}.md` : null;
}

function bind(pg, path) {
	pg.bound = path;
	keepBinding(PAGES_PAGE, path);
}

const writeDraft = (pg) => keepDraft(PAGES_PAGE, { name: pg.nameInput.value, text: pg.editor.getValue() });
const dropDraft = () => forgetDraft(PAGES_PAGE);

/* the files the page is saved as, below the name */
function describeFiles(pg, path) {
	pg.fileLabel.textContent = '';
	if (path) {
		pg.fileLabel.append(
			'Files: ',
			el('code', { text: path }),
			' (the text) and ',
			el('code', { text: WS.htmlPath(path) }),
			' (the page of the site). Link it as ',
			el('code', { text: `${nameOf(pg)}.html` }),
			', for example as imprintUrl or privacyUrl.',
		);
		return;
	}
	pg.fileLabel.append(
		'The page is saved as ',
		el('code', { text: `${WS.PAGES_DIR}<name>.md` }),
		' and ',
		el('code', { text: 'site/<name>.html' }),
		'.',
	);
}

/* the problems with the name, in the bar, and the files it stands for */
function update(pg) {
	const path = target(pg);
	const taken = !!path && !!pg.bound && path !== pg.bound && WS.has(path);
	const untouched = !pg.bound && !nameOf(pg) && !pg.editor.getValue();
	describeFiles(pg, path);
	pg.result.update({
		problems: pageNameProblems(nameOf(pg), path, taken).map((text) => ({ text: text, field: pg.nameInput })),
		file: path ? WS.htmlPath(path) : 'site/<name>.html',
		state: fileState({ instance: !!WS.active(), saved: !!pg.bound && !taken }),
		untouched: untouched,
	});
}

function show(pg, fileName, text) {
	pg.loading = true;
	pg.nameInput.value = fileName;
	pg.editor.setValue(text);
	pg.editor.markSaved();
	pg.loading = false;
	update(pg);
}

/* shows the message of a failed promise in the status */
function report(pg, promise) {
	return promise.catch((error) => {
		pg.status.textContent = error.message;
	});
}

function cancelSave(pg) {
	clearTimeout(pg.saveTimer);
	pg.saveTimer = null;
}

/* writes the page to the loaded instance; a new name moves both files */
function save(pg) {
	cancelSave(pg);
	const path = target(pg);
	if (!pg.bound || !path) return;
	if (path !== pg.bound) {
		if (WS.has(path)) return;
		WS.move(pg.bound, path);
		if (!WS.has(WS.htmlPath(path))) WS.move(WS.htmlPath(pg.bound), WS.htmlPath(path));
		bind(pg, path);
	}
	report(pg, savePage(pg.bound, pg.editor.getValue()));
}

/* saves what waits to be saved */
function flush(pg) {
	if (pg.saveTimer) save(pg);
}

function changed(pg) {
	if (pg.loading) return;
	update(pg);
	if (!pg.bound) {
		writeDraft(pg);
		return;
	}
	clearTimeout(pg.saveTimer);
	pg.saveTimer = setTimeout(() => save(pg), SAVE_DELAY);
}

function open(pg, path) {
	bind(pg, path);
	show(pg, path.slice(WS.PAGES_DIR.length).replace(/\.md$/i, ''), WS.text(path) || '');
}

function openDraft(pg) {
	bind(pg, null);
	const draft = readDraft(PAGES_PAGE);
	show(
		pg,
		draft && typeof draft.name === 'string' ? draft.name : '',
		draft && typeof draft.text === 'string' ? draft.text : '',
	);
}

export {
	bind,
	cancelSave,
	changed,
	dropDraft,
	flush,
	nameOf,
	open,
	openDraft,
	report,
	save,
	show,
	target,
	update,
	writeDraft,
};
