/* openLitfass config: the output below the forms of a page that edits one
   file: the problems, the JSON and what to do with it. */
import { downloadBlob } from './downloads.js';
import { forgetDraft } from './drafts.js';
import { button, el } from './elements.js';
import { fileText, parseObject } from './pagefile.js';
import { bind, current, fileName, load } from './pagestate.js';

function importFile(shell, file) {
	const { ctx, status } = shell;
	const reader = new FileReader();
	reader.onload = () => {
		const read = parseObject(String(reader.result));
		if (read.error) {
			status.textContent = `${file.name} ${read.error}`;
			return;
		}
		load(shell, read.obj);
		if (shell.spec.imported) shell.spec.imported(ctx, file.name);
		status.textContent = `Loaded ${file.name}.${ctx.bound ? ` It replaces ${ctx.bound} in the loaded instance.` : ''}`;
		ctx.touched = true;
		ctx.refresh();
	};
	reader.readAsText(file);
}

function download(shell) {
	const obj = current(shell);
	downloadBlob(new Blob([fileText(obj)], { type: 'application/json' }), fileName(shell, obj));
	shell.status.textContent = `Downloaded ${fileName(shell, obj)}.`;
}

function copy(shell) {
	const status = shell.status;
	if (!navigator.clipboard?.writeText) {
		status.textContent = 'Select the JSON and copy it by hand.';
		return;
	}
	navigator.clipboard.writeText(shell.code.textContent).then(
		() => {
			status.textContent = 'Copied to the clipboard.';
		},
		() => {
			status.textContent = 'Copying failed; select the JSON and copy it by hand.';
		},
	);
}

function startOver(shell) {
	const ctx = shell.ctx;
	const wasBound = ctx.bound;
	if (
		!window.confirm(
			`Clear all fields of this page?${wasBound ? ` ${wasBound} in the loaded instance stays as it is.` : ''}`,
		)
	)
		return;
	forgetDraft(shell.page);
	bind(shell, null);
	load(shell, {});
	if (shell.spec.cleared) shell.spec.cleared(ctx);
	shell.status.textContent = `All fields cleared.${wasBound ? ` ${wasBound} in the loaded instance is unchanged.` : ''}`;
	ctx.touched = false;
	ctx.refresh();
	shell.renderBar();
}

/* fills [data-cfg-output] of the page, if it has one */
function attachOutput(shell) {
	const { fileInput, status } = shell;
	fileInput.addEventListener('change', () => {
		if (fileInput.files[0]) importFile(shell, fileInput.files[0]);
		fileInput.value = '';
	});
	const actions = el('div', { class: 'cfg-actions' }, [
		button('Download', () => download(shell), 'cfg-button cfg-primary'),
		button('Copy', () => copy(shell)),
		button('Import a file…', () => fileInput.click()),
		button('Start over', () => startOver(shell)),
		status,
		fileInput,
	]);
	const out = shell.main.querySelector('[data-cfg-output]');
	if (!out) return;
	out.classList.add('cfg-output');
	out.append(shell.warnings, shell.fileLabel, el('pre', {}, [shell.code]), actions);
}

export { attachOutput };
