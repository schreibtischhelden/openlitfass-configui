/* openLitfass config: the shell of a page that edits one file of an
   instance. Its page spec (assets/kinds/<kind>/page.js) builds the form
   from the schema; the JSON is rebuilt on every change,
   can be shown, downloaded and copied from the result bar or loaded from
   an existing file. Nothing is sent anywhere; a draft is kept in localStorage
   so that leaving the page does not lose the input. */
import { binding, readDraft } from './drafts.js';
import { el } from './elements.js';
import { requestedPath } from './menu/treemodel.js';
import { renderBar } from './pagebar.js';
import { fileText, startFile } from './pagefile.js';
import { attachOutput } from './pageoutput.js';
import { current, load, openFromInstance, refresh } from './pagestate.js';
import { goTo } from './resultbar.js';
import * as WS from './workspace.js';

/* the state of the page and the elements it fills; ctx is what the spec
   gets */
function shellOf(main, spec, page) {
	const shell = {
		main: main,
		spec: spec,
		page: page,
		/* commit: a value was entered for good, see pagestate.js */
		ctx: { main: main, refresh: () => {}, bound: null, touched: false, commit: false },
		/* what was just removed or discarded, shown with "Undo" */
		notice: null,
		multi: !!spec.folder,
		pending: false,
		top: main.querySelector('[data-cfg-import]'),
		code: el('code'),
		/* the bar and its message line, set by attachOutput */
		result: null,
		status: null,
		/* the file the empty forms give */
		emptyText: '',
		/* the text the form was filled from, see outputText of pagestate.js */
		source: null,
		fileInput: el('input', { type: 'file', accept: '.json,application/json', hidden: '' }),
		renderBar: () => renderBar(shell),
	};
	const ctx = shell.ctx;
	ctx.refresh = () => refresh(shell);
	ctx.load = (obj) => {
		load(shell, obj);
		ctx.refresh();
	};
	ctx.renderBar = shell.renderBar;
	return shell;
}

/* every change of a form rebuilds the file */
function listen(shell) {
	const { main, ctx, top } = shell;
	const edited = (event) => {
		if (top?.contains(event.target)) return;
		ctx.touched = true;
		if (event.type === 'change') ctx.commit = true;
		// "Undo" of discarded changes would overwrite what is typed now
		if (shell.notice?.untilEdit) {
			shell.notice = null;
			shell.renderBar();
		}
		ctx.refresh();
	};
	main.addEventListener('input', edited);
	main.addEventListener('change', edited);
}

/* focuses the field the address names, once the form has built what the
   file needs */
function focusField(shell, path) {
	if (!path) return;
	setTimeout(() => {
		const input = shell.spec.find?.(shell.ctx, path);
		if (input) goTo(input);
	});
}

/* opens the file of the loaded instance the page edits, else the draft */
function start(shell) {
	const { spec, ctx } = shell;
	const draft = readDraft(shell.page);
	shell.emptyText = fileText(current(shell));
	const params = new URLSearchParams(window.location.search);
	const requested = shell.multi ? requestedPath(spec.folder, params.get('file')) : null;
	const fresh = shell.multi && params.has('new');
	const stored = binding(shell.page);
	const file = startFile(spec, {
		active: WS.active(),
		requested: requested,
		stored: stored,
		fresh: fresh,
		has: WS.has,
	});
	if (file && openFromInstance(shell, file)) {
		focusField(shell, params.get('field'));
		return;
	}
	ctx.bound = null;
	// a new file only takes up a draft that belongs to no file
	const wanted = fresh ? !stored : !requested;
	if (wanted && draft?.obj && typeof draft.obj === 'object') {
		load(shell, draft.obj, typeof draft.text === 'string' ? draft.text : undefined);
		if (spec.restore && draft.meta) spec.restore(ctx, draft.meta);
	}
	if (requested && !file && WS.active()) shell.status.textContent = `${requested} is not in the loaded instance.`;
	ctx.refresh();
}

/**
 * Sets up a page that edits one file of an instance.
 *
 * @param {Element} main the rendered page
 * @param {Record<string, any>} spec the page spec of the kind of file
 * @param {string} page the name of the page, which is the kind of file
 */
function setUp(main, spec, page) {
	const shell = shellOf(main, spec, page);
	attachOutput(shell);
	listen(shell);
	spec.init(shell.ctx);
	start(shell);
	shell.renderBar();
	WS.onChange(shell.renderBar);
}

export { setUp };
