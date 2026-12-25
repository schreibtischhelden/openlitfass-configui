/* openLitfass config: the shell of a page that edits one file of an
   instance. A page spec (assets/kinds/<kind>/page.js) maps the fields of
   the :::form blocks to JSON keys; the JSON is rebuilt on every change,
   can be shown, downloaded and copied from the result bar or loaded from
   an existing file. Nothing is sent anywhere; a draft is kept in localStorage
   so that leaving the page does not lose the input. */
import { binding, readDraft } from './drafts.js';
import { el } from './elements.js';
import { renderBar } from './pagebar.js';
import { fileText, startFile } from './pagefile.js';
import { attachOutput } from './pageoutput.js';
import { current, load, openFromInstance, refresh } from './pagestate.js';
import * as WS from './workspace.js';

/* the state of the page and the elements it fills; ctx is what the spec
   gets */
function shellOf(main, spec, page) {
	const shell = {
		main: main,
		spec: spec,
		page: page,
		ctx: { main: main, extras: {}, refresh: () => {}, bound: null, touched: false },
		multi: !!spec.folder,
		pending: false,
		top: main.querySelector('[data-cfg-import]'),
		code: el('code'),
		/* the bar and its message line, set by attachOutput */
		result: null,
		status: null,
		/* the file the empty forms give */
		emptyText: '',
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
	// the forms are only edited live; Enter in a single-field form must not do anything
	main.addEventListener('mdp:form-submit', (event) => event.preventDefault());
	const edited = (event) => {
		if (top?.contains(event.target)) return;
		ctx.touched = true;
		ctx.refresh();
	};
	main.addEventListener('input', edited);
	main.addEventListener('change', edited);
}

/* opens the file of the loaded instance the page edits, else the draft */
function start(shell) {
	const { spec, ctx } = shell;
	const draft = readDraft(shell.page);
	shell.emptyText = fileText(current(shell));
	const requested = new URLSearchParams(window.location.search).get('file');
	const file = startFile(spec, {
		active: WS.active(),
		requested: requested,
		stored: binding(shell.page),
		has: WS.has,
	});
	if (file && openFromInstance(shell, file)) return;
	ctx.bound = null;
	if (draft?.obj && typeof draft.obj === 'object' && !(requested && shell.multi)) {
		load(shell, draft.obj);
		if (spec.restore && draft.meta) spec.restore(ctx, draft.meta);
	}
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
