/* openLitfass config: the state of a page that edits one file: the object
   the forms give, the file of the loaded instance it is bound to, the
   output below the forms. `shell` is made by assets/pageshell.js. */
import { keepBinding, keepDraft } from './drafts.js';
import { field } from './formfields.js';
import { extraKeys, fileText, unknownFieldProblems, withExtras } from './pagefile.js';
import { fileState } from './resulttext.js';
import * as WS from './workspace.js';

/* the object of the file as the forms give it */
function current(shell) {
	return withExtras(shell.spec.build(shell.ctx), shell.ctx.extras);
}

function fileName(shell, obj) {
	const file = shell.spec.file;
	return typeof file === 'function' ? file(obj, shell.ctx) : file;
}

/* the path of the file in an instance */
function filePath(shell, obj) {
	return (shell.spec.folder || '') + fileName(shell, obj);
}

/* fills the forms from the object of a file */
function load(shell, obj) {
	const { main, spec, ctx } = shell;
	main.querySelectorAll('form').forEach((form) => form.reset());
	ctx.extras = extraKeys(obj, spec.keys ? spec.keys(obj) : [], spec.drop);
	spec.load(ctx, obj);
	main.querySelectorAll('form').forEach((form) => form.dispatchEvent(new CustomEvent('cfg:filled')));
}

/* ctx.bound: the path of the file in the loaded instance that this page
   edits; changes made by the user are saved there. */
function bind(shell, path) {
	shell.ctx.bound = path;
	keepBinding(shell.page, path);
}

/* empties the forms for a file that is not in the loaded instance */
function newFile(shell) {
	bind(shell, null);
	load(shell, {});
	if (shell.spec.cleared) shell.spec.cleared(shell.ctx);
	shell.ctx.touched = false;
	shell.ctx.refresh();
}

function openFromInstance(shell, path) {
	const obj = WS.get(path);
	if (!obj) {
		shell.status.textContent = `${path} in the loaded instance is not valid JSON; fix it in an editor first.`;
		return false;
	}
	bind(shell, path);
	load(shell, obj);
	if (shell.spec.imported) shell.spec.imported(shell.ctx, path.split('/').pop());
	shell.ctx.touched = false;
	shell.ctx.refresh();
	return true;
}

function addToInstance(shell) {
	const obj = current(shell);
	const path = filePath(shell, obj);
	if (WS.has(path) && !window.confirm(`${path} already exists in the loaded instance. Replace it?`)) return;
	bind(shell, path);
	shell.ctx.touched = true;
	WS.save(path, obj);
	shell.status.textContent = `Added ${path} to the loaded instance.`;
	shell.ctx.refresh();
	shell.renderBar();
}

/* saves the changes to the bound file of the loaded instance, under its
   new path if the file name changed; returns the problem if that path is
   taken, else '' */
function saveToInstance(shell, obj) {
	const ctx = shell.ctx;
	if (!ctx.bound || !ctx.touched) return '';
	const target = filePath(shell, obj);
	if (target !== ctx.bound && WS.has(target))
		return (
			'“' +
			target +
			'” already exists in the loaded instance. Choose another file name; until then the changes are not saved there.'
		);
	if (target !== ctx.bound) {
		WS.move(ctx.bound, target);
		bind(shell, target);
	}
	WS.save(ctx.bound, obj, shell.spec.drop);
	return '';
}

/* shows the file the forms give and what is wrong with it, saves it to the
   loaded instance and keeps the draft */
function show(shell, obj) {
	const { spec, ctx, main } = shell;
	const text = fileText(obj);
	shell.code.textContent = text;
	if (spec.changed) spec.changed(obj, ctx);
	const problems = (spec.validate ? spec.validate(obj, ctx) : []).concat(unknownFieldProblems(shell.page, obj));
	const taken = saveToInstance(shell, obj);
	if (taken) problems.unshift({ text: taken, field: field(main, 'file_name') });
	const untouched = !ctx.touched && !ctx.bound && text === shell.emptyText;
	shell.result.update({
		problems: problems,
		notes: spec.notes ? spec.notes(ctx) : [],
		file: filePath(shell, obj),
		state: fileState({ instance: !!WS.active(), saved: !!ctx.bound && !taken }),
		untouched: untouched,
	});
	keepDraft(shell.page, { obj: obj, meta: spec.meta ? spec.meta(ctx) : null });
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

export { addToInstance, bind, current, fileName, load, newFile, openFromInstance, refresh };
