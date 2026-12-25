/* openLitfass config: the result of a page that edits one file: the bar
   with the problems, the JSON and what to do with it, and reading a file
   into the forms. */
import { downloadBlob } from './downloads.js';
import { el } from './elements.js';
import { parseObject } from './pagefile.js';
import { current, fileName, load, outputText } from './pagestate.js';
import { resultBar } from './resultbar.js';

function importFile(shell, file) {
	const { ctx, status } = shell;
	const reader = new FileReader();
	reader.onload = () => {
		const read = parseObject(String(reader.result));
		if (read.error) {
			status.textContent = `${file.name} ${read.error}`;
			return;
		}
		load(shell, read.obj, String(reader.result));
		if (shell.spec.imported) shell.spec.imported(ctx, file.name);
		status.textContent = `Loaded ${file.name}.${ctx.bound ? ` It replaces ${ctx.bound} in the loaded instance.` : ''}`;
		ctx.touched = true;
		ctx.commit = true;
		ctx.refresh();
	};
	reader.readAsText(file);
}

function download(shell) {
	const obj = current(shell);
	downloadBlob(new Blob([outputText(shell, obj)], { type: 'application/json' }), fileName(shell, obj));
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

/* puts the result bar in the place of [data-cfg-output] of the page */
function attachOutput(shell) {
	const { fileInput } = shell;
	fileInput.addEventListener('change', () => {
		if (fileInput.files[0]) importFile(shell, fileInput.files[0]);
		fileInput.value = '';
	});
	const mount = shell.main.querySelector('[data-cfg-output]');
	shell.result = resultBar(mount, {
		download: () => download(shell),
		reveal: () => shell.spec.reveal(shell.ctx),
		preview: [el('pre', { tabindex: '0', 'aria-label': 'JSON' }, [shell.code])],
		previewLabel: 'Show JSON',
		actions: [['Copy', () => copy(shell)]],
	});
	shell.status = shell.result.message;
	shell.result.element.after(fileInput);
}

export { attachOutput };
