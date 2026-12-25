/* openLitfass config: the shell of a page that edits one file of an
   instance. A page spec (assets/kinds/<kind>/page.js) maps the fields of
   the :::form blocks to JSON keys; the JSON is rebuilt on every change,
   shown below the forms and can be downloaded, copied or loaded from an
   existing file. Nothing is sent anywhere; a draft is kept in localStorage
   so that leaving the page does not lose the input. */
import * as CORE from './corecheck.js';
import { downloadZip } from './downloads.js';
import { BOUND_PREFIX, DRAFT_PREFIX } from './drafts.js';
import { button, el } from './elements.js';
import * as WS from './workspace.js';

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
function setUp(main, spec, page) {
	/* ctx.bound: the path of the file in the loaded instance that this
	   page edits; changes made by the user are saved there. */
	const ctx = { main: main, extras: {}, refresh: () => {}, bound: null, touched: false };
	const out = main.querySelector('[data-cfg-output]');
	const code = el('code');
	const warnings = el('ul', { class: 'cfg-warnings' });
	const status = el('span', { class: 'cfg-status', role: 'status' });
	const fileInput = el('input', { type: 'file', accept: '.json,application/json', hidden: '' });
	const fileLabel = el('p', { class: 'cfg-file' });

	function current() {
		const obj = spec.build(ctx);
		Object.keys(ctx.extras).forEach((key) => {
			if (!(key in obj)) obj[key] = ctx.extras[key];
		});
		return obj;
	}

	function fileName(obj) {
		return typeof spec.file === 'function' ? spec.file(obj, ctx) : spec.file;
	}

	function load(obj) {
		main.querySelectorAll('form').forEach((form) => form.reset());
		const known = spec.keys ? spec.keys(obj) : [];
		ctx.extras = {};
		Object.keys(obj).forEach((key) => {
			if (known.indexOf(key) < 0 && (spec.drop || []).indexOf(key) < 0) ctx.extras[key] = obj[key];
		});
		spec.load(ctx, obj);
		main.querySelectorAll('form').forEach((form) => form.dispatchEvent(new CustomEvent('cfg:filled')));
	}

	let pending = false;
	ctx.refresh = () => {
		if (pending) return;
		pending = true;
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
		setTimeout(() => {
			pending = false;
			const obj = current();
			code.textContent = `${JSON.stringify(obj, null, 2)}\n`;
			if (spec.changed) spec.changed(obj, ctx);
			const problems = spec.validate ? spec.validate(obj, ctx) : [];
			// fields the form has no input for are kept; the core refuses those it does not know
			CORE.fields(page, obj).forEach((text) =>
				problems.push(
					text.charAt(0).toUpperCase() +
						text.slice(1) +
						'. ' +
						CORE.effectSentence(page) +
						' Correct it in the file and load the file again.',
				),
			);
			if (ctx.bound && ctx.touched) {
				const target = (spec.folder || '') + fileName(obj);
				if (target !== ctx.bound && WS.has(target)) {
					problems.unshift(
						'“' +
							target +
							'” already exists in the loaded instance. Choose another file name; until then the changes are not saved there.',
					);
				} else {
					if (target !== ctx.bound) {
						WS.move(ctx.bound, target);
						bind(target);
					}
					WS.save(ctx.bound, obj, spec.drop);
				}
			}
			warnings.textContent = '';
			problems.forEach((p) => warnings.appendChild(el('li', { text: p })));
			warnings.hidden = !problems.length;
			fileLabel.textContent = '';
			fileLabel.appendChild(document.createTextNode('File: '));
			fileLabel.appendChild(el('code', { text: (spec.folder || '') + fileName(obj) }));
			try {
				localStorage.setItem(
					DRAFT_PREFIX + page,
					JSON.stringify({ obj: obj, meta: spec.meta ? spec.meta(ctx) : null }),
				);
			} catch {}
		});
	};

	function importFile(file) {
		const reader = new FileReader();
		reader.onload = () => {
			let obj;
			try {
				obj = JSON.parse(String(reader.result).replace(/^﻿/, ''));
			} catch (e) {
				status.textContent = `${file.name} is not valid JSON: ${e.message}`;
				return;
			}
			if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
				status.textContent = `${file.name} does not contain a JSON object.`;
				return;
			}
			load(obj);
			if (spec.imported) spec.imported(ctx, file.name);
			status.textContent = `Loaded ${file.name}.${ctx.bound ? ` It replaces ${ctx.bound} in the loaded instance.` : ''}`;
			ctx.touched = true;
			ctx.refresh();
		};
		reader.readAsText(file);
	}

	fileInput.addEventListener('change', () => {
		if (fileInput.files[0]) importFile(fileInput.files[0]);
		fileInput.value = '';
	});

	const actions = el('div', { class: 'cfg-actions' }, [
		button(
			'Download',
			() => {
				const obj = current();
				const blob = new Blob([`${JSON.stringify(obj, null, 2)}\n`], { type: 'application/json' });
				const url = URL.createObjectURL(blob);
				const link = el('a', { href: url, download: fileName(obj) });
				document.body.appendChild(link);
				link.click();
				link.remove();
				setTimeout(() => URL.revokeObjectURL(url), 1000);
				status.textContent = `Downloaded ${fileName(obj)}.`;
			},
			'cfg-button cfg-primary',
		),
		button('Copy', () => {
			const text = code.textContent;
			const done = () => {
				status.textContent = 'Copied to the clipboard.';
			};
			if (navigator.clipboard?.writeText) {
				navigator.clipboard.writeText(text).then(done, () => {
					status.textContent = 'Copying failed; select the JSON and copy it by hand.';
				});
			} else {
				status.textContent = 'Select the JSON and copy it by hand.';
			}
		}),
		button('Import a file…', () => fileInput.click()),
		button('Start over', () => {
			const wasBound = ctx.bound;
			if (
				!window.confirm(
					`Clear all fields of this page?${wasBound ? ` ${wasBound} in the loaded instance stays as it is.` : ''}`,
				)
			)
				return;
			try {
				localStorage.removeItem(DRAFT_PREFIX + page);
			} catch {}
			bind(null);
			load({});
			if (spec.cleared) spec.cleared(ctx);
			status.textContent = `All fields cleared.${wasBound ? ` ${wasBound} in the loaded instance is unchanged.` : ''}`;
			ctx.touched = false;
			ctx.refresh();
			renderBar();
		}),
		status,
		fileInput,
	]);

	if (out) {
		out.classList.add('cfg-output');
		out.appendChild(warnings);
		out.appendChild(fileLabel);
		out.appendChild(el('pre', {}, [code]));
		out.appendChild(actions);
	}

	/* ----- the loaded instance ----- */

	const multi = !!spec.folder;

	function bind(path) {
		ctx.bound = path;
		try {
			if (path) localStorage.setItem(BOUND_PREFIX + page, path);
			else localStorage.setItem(BOUND_PREFIX + page, '');
		} catch {}
	}

	function storedBinding() {
		try {
			return localStorage.getItem(BOUND_PREFIX + page);
		} catch {
			return null;
		}
	}

	function openFromInstance(path) {
		const obj = WS.get(path);
		if (!obj) {
			status.textContent = `${path} in the loaded instance is not valid JSON; fix it in an editor first.`;
			return false;
		}
		bind(path);
		load(obj);
		if (spec.imported) spec.imported(ctx, path.split('/').pop());
		ctx.touched = false;
		ctx.refresh();
		return true;
	}

	function addToInstance() {
		const obj = current();
		const path = (spec.folder || '') + fileName(obj);
		if (WS.has(path) && !window.confirm(`${path} already exists in the loaded instance. Replace it?`)) return;
		bind(path);
		ctx.touched = true;
		WS.save(path, obj);
		status.textContent = `Added ${path} to the loaded instance.`;
		ctx.refresh();
		renderBar();
	}

	const top = main.querySelector('[data-cfg-import]');
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	function renderBar() {
		if (!top) return;
		top.textContent = '';
		top.classList.add('cfg-import');
		if (!WS.active()) {
			top.appendChild(button('Import an existing file…', () => fileInput.click()));
			top.appendChild(
				document.createTextNode(
					' or start with an empty form. Your input is kept in this browser until you start over. To check this file against the rest of your configuration, ',
				),
			);
			top.appendChild(el('a', { href: '.', text: 'load your instance on the start page' }));
			top.appendChild(document.createTextNode('.'));
			return;
		}
		const name = WS.instanceName();
		if (multi) {
			const select = el(
				'select',
				{ 'aria-label': 'File in the loaded instance' },
				[el('option', { value: '', text: '(a new file)' })].concat(
					WS.list(spec.folder).map((p) => el('option', { value: p, text: p.slice(spec.folder.length) })),
				),
			);
			select.value = ctx.bound || '';
			select.addEventListener('change', () => {
				if (select.value) openFromInstance(select.value);
				else {
					bind(null);
					load({});
					if (spec.cleared) spec.cleared(ctx);
					ctx.touched = false;
					ctx.refresh();
				}
				renderBar();
			});
			top.appendChild(
				el('label', { class: 'cfg-bar-label' }, [`Instance “${name}”, file in ${spec.folder}: `, select]),
			);
			if (ctx.bound) {
				top.appendChild(el('span', { class: 'cfg-bar-note', text: ' Changes are saved to the loaded instance. ' }));
				top.appendChild(
					button(
						'Remove from the instance',
						() => {
							if (!window.confirm(`Remove ${ctx.bound} from the loaded instance? The fields stay filled in.`)) return;
							WS.remove(ctx.bound);
							status.textContent = `Removed ${ctx.bound} from the loaded instance.`;
							bind(null);
							renderBar();
						},
						'cfg-link cfg-danger',
					),
				);
			} else {
				top.appendChild(document.createTextNode(' '));
				top.appendChild(button('Add to the instance', addToInstance));
			}
		} else if (ctx.bound) {
			top.appendChild(
				document.createTextNode(`Editing ${spec.file} of the loaded instance “${name}”; changes are saved there. `),
			);
		} else if (WS.has(spec.file)) {
			top.appendChild(document.createTextNode(`The loaded instance “${name}” has a ${spec.file}. `));
			top.appendChild(
				button('Edit it', () => {
					openFromInstance(spec.file);
					renderBar();
				}),
			);
		} else {
			top.appendChild(document.createTextNode(`The loaded instance “${name}” has no ${spec.file} yet. `));
			top.appendChild(button('Add this one', addToInstance));
		}
		top.appendChild(document.createTextNode(' '));
		top.appendChild(button('Download all (ZIP)', () => downloadZip(status)));
		top.appendChild(document.createTextNode(' '));
		top.appendChild(el('a', { href: '.', text: 'Overview' }));
	}

	ctx.load = (obj) => {
		load(obj);
		ctx.refresh();
	};
	ctx.renderBar = renderBar;

	// the forms are only edited live; Enter in a single-field form must not do anything
	main.addEventListener('mdp:form-submit', (event) => event.preventDefault());
	const edited = (event) => {
		if (top?.contains(event.target)) return;
		ctx.touched = true;
		ctx.refresh();
	};
	main.addEventListener('input', edited);
	main.addEventListener('change', edited);

	spec.init(ctx);

	let draft = null;
	try {
		draft = JSON.parse(localStorage.getItem(DRAFT_PREFIX + page) || 'null');
	} catch {}
	const requested = new URLSearchParams(window.location.search).get('file');
	const stored = storedBinding();
	let start = null;
	if (WS.active()) {
		if (multi)
			start =
				[requested, requested === null ? stored : null].find((p) => p && p.indexOf(spec.folder) === 0 && WS.has(p)) ||
				null;
		else if (WS.has(spec.file) && stored !== '') start = spec.file;
	}
	// a singleton page stays unbound when the user chose "Start over" on it
	// (stored ''); otherwise it edits the instance's file
	if (!(start && openFromInstance(start))) {
		ctx.bound = null;
		if (draft?.obj && typeof draft.obj === 'object' && !(requested && multi)) {
			load(draft.obj);
			if (spec.restore && draft.meta) spec.restore(ctx, draft.meta);
		}
		ctx.refresh();
	}
	renderBar();
	WS.onChange(renderBar);
}

export { setUp };
