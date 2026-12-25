/* openLitfass config: the bar above the forms of a page that edits one
   file: where the file comes from and, with a loaded instance, what can be
   done with it there. */
import { downloadZip } from './downloads.js';
import { forgetDraft } from './drafts.js';
import { el } from './elements.js';
import { actionButton, focusAction, keepingFocus, noticeNode } from './notice.js';
import { newFile, openFromInstance } from './pagestate.js';
import * as WS from './workspace.js';

function startOver(shell) {
	if (!window.confirm('Clear all fields of this page?')) return;
	forgetDraft(shell.page);
	shell.notice = null;
	newFile(shell);
	shell.status.textContent = 'All fields cleared.';
	renderBar(shell);
}

/* shows what happened with "Undo" and moves the focus there */
function announce(shell, notice) {
	shell.notice = notice;
	shell.status.textContent = notice.text;
	renderBar(shell);
	focusAction(shell.top, 'undo');
}

/* the undo of a notice: the file is back and the page shows it again */
function reopen(shell, path, text) {
	shell.notice = null;
	openFromInstance(shell, path);
	shell.status.textContent = text;
	renderBar(shell);
	focusAction(shell.top, 'remove');
}

function removeFromInstance(shell) {
	const path = shell.ctx.bound;
	const undo = WS.removeWithUndo([path]);
	newFile(shell);
	announce(shell, {
		text: `Removed ${path} from the instance.`,
		undo: () => {
			if (undo().length) {
				shell.status.textContent = `${path} exists again in the instance; nothing was undone.`;
				return;
			}
			reopen(shell, path, `${path} is back in the instance.`);
		},
	});
}

function discardChanges(shell) {
	const path = shell.ctx.bound;
	const discarded = WS.discard(path);
	if (!discarded) return;
	openFromInstance(shell, discarded.path);
	announce(shell, {
		text: `Discarded the changes to ${path}.`,
		untilEdit: true,
		undo: () => {
			discarded.undo();
			reopen(shell, path, `The changes to ${path} are back.`);
		},
	});
}

const importButton = (shell) => actionButton('import', 'Import a file…', () => shell.fileInput.click());
const startOverButton = (shell) => actionButton('start-over', 'Start over', () => startOver(shell));

function withoutInstance(shell) {
	shell.top.append(
		importButton(shell),
		' ',
		startOverButton(shell),
		' Your input is kept in this browser until you start over. To check this file against the rest of your configuration, ',
		el('a', { href: '.', text: 'load your instance on the start page' }),
		'.',
	);
}

/* the file of the instance the page edits */
function boundNodes(shell, name) {
	const path = shell.ctx.bound;
	const nodes = [
		el('span', { class: 'cfg-bar-note' }, [
			'Editing ',
			el('code', { text: path }),
			` of the instance “${name}”; changes are kept in this browser. `,
		]),
		actionButton(
			'remove',
			`Remove ${path.split('/').pop()} from the instance`,
			() => removeFromInstance(shell),
			'cfg-link cfg-danger',
		),
	];
	if (WS.canDiscard(path)) {
		nodes.push(
			' ',
			actionButton('discard', 'Discard changes', () => discardChanges(shell)),
		);
	}
	return nodes;
}

/* a page that edits no file of the instance yet */
function unboundNodes(shell, name) {
	const { folder, file } = shell.spec;
	if (folder) return [`A new file for the instance “${name}”; it is added once it has a file name. `];
	if (!WS.has(file)) return [`The instance “${name}” has no ${file} yet; it is added once you change the form. `];
	return [
		`The instance “${name}” has a ${file}. `,
		actionButton('edit', 'Edit it', () => {
			openFromInstance(shell, file);
			renderBar(shell);
		}),
	];
}

function instanceBar(shell) {
	const name = WS.instanceName();
	const bound = !!shell.ctx.bound;
	shell.top.append(
		...(bound ? boundNodes(shell, name) : unboundNodes(shell, name)),
		' ',
		importButton(shell),
		...(bound ? [] : [' ', startOverButton(shell)]),
		' ',
		actionButton('download', 'Download all (ZIP)', () => downloadZip(shell.status)),
		' ',
		el('a', { href: '.', text: 'Overview' }),
	);
}

/* fills [data-cfg-import] of the page, if it has one */
function renderBar(shell) {
	const top = shell.top;
	if (!top) return;
	keepingFocus(top, () => {
		top.textContent = '';
		top.classList.add('cfg-import');
		if (shell.notice) top.append(noticeNode(shell.notice));
		if (WS.active()) instanceBar(shell);
		else withoutInstance(shell);
		// the forms not built from the schema (#118) have no version
		if (shell.ctx.version) top.append(el('span', { class: 'cfg-schema', text: `Schema: ${shell.ctx.version.label}` }));
	});
}

export { renderBar };
