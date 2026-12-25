/* openLitfass config: the bar above the forms of a page that edits one
   file: where the file comes from and, with a loaded instance, which file
   of the instance the page edits. */
import { downloadZip } from './downloads.js';
import { forgetDraft } from './drafts.js';
import { button, el } from './elements.js';
import { addToInstance, bind, newFile, openFromInstance } from './pagestate.js';
import * as WS from './workspace.js';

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
	newFile(shell);
	shell.status.textContent = `All fields cleared.${wasBound ? ` ${wasBound} in the loaded instance is unchanged.` : ''}`;
	renderBar(shell);
}

/* the two actions that replace what the form holds */
function fileButtons(shell) {
	return [button('Import a file…', () => shell.fileInput.click()), ' ', button('Start over', () => startOver(shell))];
}

function withoutInstance(shell) {
	shell.top.append(
		...fileButtons(shell),
		' Your input is kept in this browser until you start over. To check this file against the rest of your configuration, ',
		el('a', { href: '.', text: 'load your instance on the start page' }),
		'.',
	);
}

/* the files of the page's folder in the loaded instance */
function fileSelect(shell) {
	const folder = shell.spec.folder;
	const select = el(
		'select',
		{ 'aria-label': 'File in the loaded instance' },
		[el('option', { value: '', text: '(a new file)' })].concat(
			WS.list(folder).map((p) => el('option', { value: p, text: p.slice(folder.length) })),
		),
	);
	select.value = shell.ctx.bound || '';
	select.addEventListener('change', () => {
		if (select.value) openFromInstance(shell, select.value);
		else newFile(shell);
		renderBar(shell);
	});
	return select;
}

function removeFromInstance(shell) {
	const bound = shell.ctx.bound;
	if (!window.confirm(`Remove ${bound} from the loaded instance? The fields stay filled in.`)) return;
	WS.remove(bound);
	shell.status.textContent = `Removed ${bound} from the loaded instance.`;
	bind(shell, null);
	renderBar(shell);
}

/* a page of a folder: one file of several */
function folderBar(shell, name) {
	const top = shell.top;
	top.appendChild(
		el('label', { class: 'cfg-bar-label' }, [`Instance “${name}”, file in ${shell.spec.folder}: `, fileSelect(shell)]),
	);
	if (shell.ctx.bound) {
		top.append(
			el('span', { class: 'cfg-bar-note', text: ' Changes are saved to the loaded instance. ' }),
			button('Remove from the instance', () => removeFromInstance(shell), 'cfg-link cfg-danger'),
		);
	} else {
		top.append(
			' ',
			button('Add to the instance', () => addToInstance(shell)),
		);
	}
}

/* a page of a single file */
function fileBar(shell, name) {
	const top = shell.top;
	const file = shell.spec.file;
	if (shell.ctx.bound) {
		top.append(`Editing ${file} of the loaded instance “${name}”; changes are saved there. `);
	} else if (WS.has(file)) {
		top.append(
			`The loaded instance “${name}” has a ${file}. `,
			button('Edit it', () => {
				openFromInstance(shell, file);
				renderBar(shell);
			}),
		);
	} else {
		top.append(
			`The loaded instance “${name}” has no ${file} yet. `,
			button('Add this one', () => addToInstance(shell)),
		);
	}
}

/* fills [data-cfg-import] of the page, if it has one */
function renderBar(shell) {
	const top = shell.top;
	if (!top) return;
	top.textContent = '';
	top.classList.add('cfg-import');
	if (!WS.active()) {
		withoutInstance(shell);
		return;
	}
	if (shell.multi) folderBar(shell, WS.instanceName());
	else fileBar(shell, WS.instanceName());
	top.append(
		' ',
		...fileButtons(shell),
		' ',
		button('Download all (ZIP)', () => downloadZip(shell.status)),
		' ',
		el('a', { href: '.', text: 'Overview' }),
	);
}

export { renderBar };
