/* openLitfass config: the state of a page that edits one file: the object
   the forms give, the file of the loaded instance it is bound to, the
   output below the forms. `shell` is made by assets/pageshell.js. */
import { keepBinding, keepDraft } from './drafts.js';
import { field, getValue } from './formfields.js';
import { fileHref } from './menu/treemodel.js';
import { fileNameProblems, fileText } from './pagefile.js';
import { fileState } from './resulttext.js';
import { fileStem } from './strings.js';
import * as WS from './workspace.js';

/* the object of the file as the form gives it */
function current(shell) {
	return shell.spec.build(shell.ctx);
}

function fileName(shell, obj) {
	const file = shell.spec.file;
	return typeof file === 'function' ? file(obj, shell.ctx) : file;
}

/* the path of the file in an instance */
function filePath(shell, obj) {
	return (shell.spec.folder || '') + fileName(shell, obj);
}

/* fills the form from the object of a file; text: the file it was read from,
   if there is one */
function load(shell, obj, text) {
	shell.spec.load(shell.ctx, obj);
	shell.source = text === undefined ? null : { text: text, before: fileText(current(shell)) };
}

/* the file to show, copy and download: the text it was loaded from while
   its content is the same, else written anew */
function outputText(shell, obj) {
	const written = fileText(obj);
	const { source, ctx } = shell;
	if (source?.before === written) return source.text;
	// changed back to what was loaded before this page was opened
	return (ctx.bound && WS.textWith(ctx.bound, obj)) || written;
}

/* ctx.bound: the path of the file in the loaded instance that this page
   edits; changes made by the user are saved there. */
function bind(shell, path) {
	shell.ctx.bound = path;
	keepBinding(shell.page, path);
	if (WS.active() && shell.spec.folder) showAddress(shell.page, path);
	document.dispatchEvent(new CustomEvent('cfg:bound'));
}

/* the address names the file the form holds, so that a reload or a shared
   link shows the same one */
function showAddress(page, path) {
	const lang = new URLSearchParams(window.location.search).get('lang');
	const href = fileHref(page, path || '') + (lang ? `&lang=${encodeURIComponent(lang)}` : '');
	window.history.replaceState(window.history.state, '', href);
}

/* empties the forms for a file that is not in the loaded instance */
function newFile(shell) {
	bind(shell, null);
	load(shell, {});
	if (shell.spec.cleared) shell.spec.cleared(shell.ctx);
	shell.ctx.touched = false;
	shell.ctx.commit = false;
	shell.ctx.refresh();
}

function openFromInstance(shell, path) {
	const obj = WS.get(path);
	if (!obj) {
		shell.status.textContent = `${path} in the loaded instance is not valid JSON; fix it in an editor first.`;
		return false;
	}
	bind(shell, path);
	load(shell, obj, WS.text(path));
	if (shell.spec.imported) shell.spec.imported(shell.ctx, path.split('/').pop());
	shell.ctx.touched = false;
	shell.ctx.commit = false;
	shell.ctx.refresh();
	return true;
}

/* whether the file of the forms is one to add to the instance: the user has
   changed something and, in a folder, has given it a file name */
function joins(shell) {
	const { ctx, main, spec } = shell;
	if (!ctx.touched || !WS.active()) return false;
	return !spec.folder || (ctx.commit && !fileNameProblems(fileStem(getValue(main, 'file_name'))).length);
}

const taken = (path) =>
	`“${path}” already exists in the loaded instance. Choose another file name; until then the changes are not saved there.`;

/* returns the problem if the file cannot be added, else '' */
function addToInstance(shell, obj) {
	if (!joins(shell)) return '';
	const path = filePath(shell, obj);
	if (WS.has(path)) {
		return shell.spec.folder ? taken(path) : `${path} in the loaded instance is not valid JSON; it is not replaced.`;
	}
	bind(shell, path);
	WS.save(path, obj);
	shell.status.textContent = `Added ${path} to the instance.`;
	return '';
}

/* saves the changes to the bound file of the loaded instance, under its
   new path if the file name changed; returns the problem if that path is
   taken, else '' */
function saveToInstance(shell, obj) {
	const ctx = shell.ctx;
	if (!ctx.bound) return addToInstance(shell, obj);
	if (!ctx.touched) return '';
	const target = filePath(shell, obj);
	if (target !== ctx.bound && WS.has(target)) return taken(target);
	if (target !== ctx.bound) {
		WS.move(ctx.bound, target);
		bind(shell, target);
	}
	WS.save(ctx.bound, obj);
	return '';
}

/* shows the file the forms give and what is wrong with it, saves it to the
   loaded instance and keeps the draft */
function show(shell, obj) {
	const { spec, ctx, main } = shell;
	if (spec.changed) spec.changed(obj, ctx);
	const problems = spec.validate(obj, ctx);
	const taken = saveToInstance(shell, obj);
	if (taken) problems.unshift({ text: taken, field: field(main, 'file_name') });
	const text = outputText(shell, obj);
	shell.code.textContent = text;
	const untouched = !ctx.touched && !ctx.bound && fileText(obj) === shell.emptyText;
	shell.result.update({
		problems: problems,
		notes: spec.notes(ctx),
		file: filePath(shell, obj),
		state: fileState({ instance: !!WS.active(), saved: !!ctx.bound && !taken }),
		untouched: untouched,
	});
	// the text of an imported file, for a download after a reload
	const own = !ctx.bound && text === shell.source?.text ? { text } : {};
	keepDraft(shell.page, { obj: obj, meta: spec.meta ? spec.meta(ctx) : null, ...own });
}

/* rebuilds the file once after the changes of this task */
function refresh(shell) {
	if (shell.pending) return;
	shell.pending = true;
	setTimeout(() => {
		shell.pending = false;
		show(shell, current(shell));
	});
}

export { bind, current, fileName, load, newFile, openFromInstance, outputText, refresh };
