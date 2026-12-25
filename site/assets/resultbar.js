/* openLitfass config: the fixed bar with the result of a form page: what is
   wrong with the file, its name and the buttons to show, copy and download
   it. One panel above the bar holds the problems or the preview. */
import { button, el } from './elements.js';
import { ANNOUNCE_DELAY, statusText } from './resulttext.js';

/**
 * A problem of the file, as a sentence. With `field`, the panel links to the
 * input it is about; `reveal` first opens what holds the input, such as the
 * entry of a list, and returns it.
 *
 * @typedef {string | { text: string, field?: HTMLElement | null, reveal?: () => HTMLElement | null }} Problem
 */

/* opens what hides the field, then scrolls to it and focuses it */
function goTo(field) {
	for (let box = field.closest('details'); box; box = box.parentElement.closest('details')) box.open = true;
	// the ring shows also after a click on the link that led here
	field.focus(/** @type {FocusOptions} */ ({ preventScroll: true, focusVisible: true }));
	field.scrollIntoView({ block: 'center' });
}

/* the one place where a problem becomes a link to its field: give the
   problem a `field` (assets/pagestate.js, assets/themeform.js) */
function problemLine(bar, problem) {
	if (typeof problem === 'string' || !problem.field) {
		return el('li', { text: typeof problem === 'string' ? problem : problem.text });
	}
	const field = problem.field;
	const link = el('a', { href: `#${field.id}`, text: problem.text });
	link.addEventListener('click', (event) => {
		event.preventDefault();
		close(bar, false);
		goTo(problem.reveal?.() || field);
	});
	return el('li', {}, [link]);
}

function setExpanded(bar) {
	const { open, openers } = bar;
	openers.forEach(([node, kinds]) => node.setAttribute('aria-expanded', String(kinds.includes(open))));
}

function close(bar, returnFocus) {
	const opener = bar.opener;
	bar.open = null;
	bar.panel.hidden = true;
	setExpanded(bar);
	if (returnFocus && opener) opener.focus();
}

function open(bar, kind, opener) {
	bar.open = kind;
	bar.opener = opener;
	bar.panel.hidden = false;
	Object.keys(bar.parts).forEach((name) => {
		bar.parts[name].hidden = name !== kind;
	});
	setExpanded(bar);
	bar.panel.setAttribute('aria-label', bar.labels[kind]());
	bar.panel.focus();
}

function toggle(bar, kind, opener) {
	if (bar.open === kind) close(bar, true);
	else open(bar, kind, opener);
}

/* a button that opens and closes a part of the panel */
function opener(bar, text, kind, cls, kinds = [kind]) {
	const node = button(text, () => toggle(bar, kind, node), cls);
	node.setAttribute('aria-controls', bar.panel.id);
	bar.openers.push([node, kinds]);
	return node;
}

function download(bar, from) {
	if (!bar.count) {
		bar.options.download();
		return;
	}
	bar.options.reveal?.();
	open(bar, 'problems', from);
}

function problemsPart(bar) {
	const anyway = button('Download anyway', () => {
		close(bar, true);
		bar.options.download();
	});
	const nodes = {
		title: el('p', { class: 'cfg-result-title' }),
		list: el('ul', { class: 'cfg-warnings' }),
		notesTitle: el('p', { class: 'cfg-result-title', text: 'Notes' }),
		notes: el('ul', { class: 'cfg-result-notes' }),
		anyway: el('p', { class: 'cfg-actions' }, [anyway]),
	};
	bar.nodes = nodes;
	return el('div', {}, Object.values(nodes));
}

/* the "More actions" list of narrow screens */
function morePart(bar) {
	const items = [];
	if (bar.options.preview) {
		items.push(button(bar.options.previewLabel, () => open(bar, 'preview', bar.opener)));
	}
	(bar.options.actions || []).forEach(([text, run]) => {
		items.push(
			button(text, () => {
				close(bar, true);
				run();
			}),
		);
	});
	return el('div', { class: 'cfg-actions' }, items);
}

function panelParts(bar) {
	const { preview } = bar.options;
	bar.parts = { problems: problemsPart(bar), more: morePart(bar) };
	if (preview) {
		bar.previewFile = el('p', { class: 'cfg-result-file' });
		bar.parts.preview = el('div', {}, [bar.previewFile, ...preview]);
	}
	bar.panel.append(...Object.values(bar.parts));
}

/* the row that stays in view */
function row(bar) {
	const { options } = bar;
	bar.status = opener(bar, '', 'problems', 'cfg-button cfg-result-status');
	// asking for the problems shows them at their fields too
	bar.status.addEventListener('click', () => options.reveal?.());
	bar.ready = el('span', { class: 'cfg-result-ready' }, ['✓ Ready']);
	bar.file = el('span', { class: 'cfg-result-name' });
	bar.state = el('span', { class: 'cfg-result-state' });
	const actions = [];
	if (options.preview) actions.push(opener(bar, options.previewLabel, 'preview', 'cfg-button cfg-result-wide'));
	(options.actions || []).forEach(([text, run]) => {
		actions.push(button(text, run, 'cfg-button cfg-result-wide'));
	});
	if (actions.length) {
		actions.push(opener(bar, 'More actions', 'more', 'cfg-button cfg-result-narrow', ['more', 'preview']));
	}
	const main = button(options.downloadLabel || 'Download', () => download(bar, main), 'cfg-button cfg-primary');
	return el('div', { class: 'cfg-result-row' }, [
		bar.status,
		bar.ready,
		el('div', { class: 'cfg-result-info' }, [bar.file, bar.state, bar.message]),
		el('div', { class: 'cfg-result-buttons' }, [...actions, main]),
	]);
}

/* Escape closes the panel; so does going on to a field, which the panel must
   not cover */
function watch(bar) {
	document.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape' || !bar.open || event.defaultPrevented) return;
		if (event.target instanceof Element && event.target.closest('dialog')) return;
		event.preventDefault();
		close(bar, true);
	});
	document.addEventListener('focusin', (event) => {
		const target = event.target;
		if (bar.open && target instanceof Element && target.matches('input, select, textarea')) {
			if (!bar.element.contains(target)) close(bar, false);
		}
	});
}

/* the space a focused field needs above the bar */
function measure(rowElement) {
	new ResizeObserver(() => {
		document.documentElement.style.setProperty('--cfg-result-h', `${rowElement.offsetHeight}px`);
	}).observe(rowElement);
}

/* the count is announced once it stays the same, not on every keystroke */
function announce(bar, text) {
	clearTimeout(bar.timer);
	if (bar.spoken === null) {
		bar.spoken = text;
		return;
	}
	bar.timer = setTimeout(() => {
		if (text === bar.spoken) return;
		bar.spoken = text;
		bar.announcer.textContent = text;
	}, ANNOUNCE_DELAY);
}

function showList(list, items) {
	list.textContent = '';
	list.append(...items);
	list.hidden = !items.length;
}

function showProblems(bar, problems, notes) {
	const key = JSON.stringify([problems.map((p) => (typeof p === 'string' ? p : [p.text, p.field?.id])), notes]);
	if (key === bar.shown) return;
	bar.shown = key;
	const { nodes } = bar;
	const count = problems.length;
	nodes.title.textContent = `${count} ${count === 1 ? 'problem' : 'problems'} in this file`;
	nodes.title.hidden = !count;
	showList(
		nodes.list,
		problems.map((p) => problemLine(bar, p)),
	);
	nodes.notesTitle.hidden = !notes.length;
	showList(
		nodes.notes,
		notes.map((text) => el('li', { text: text })),
	);
	nodes.anyway.hidden = !count;
}

/**
 * Shows the state of the file in the bar.
 *
 * @param {ReturnType<typeof create>} bar
 * @param {{ problems?: Problem[], notes?: string[], file: string, state: string, untouched?: boolean }} now
 *   `untouched`: the form is empty and the user has not typed into it
 */
function update(bar, now) {
	const problems = now.problems || [];
	const notes = now.notes || [];
	bar.count = problems.length;
	const text = statusText(problems.length, notes.length, !!now.untouched);
	const listed = problems.length > 0 || notes.length > 0;
	bar.status.textContent = text;
	bar.status.hidden = !listed;
	bar.status.classList.toggle('cfg-result-bad', problems.length > 0 && !now.untouched);
	bar.ready.hidden = listed;
	bar.file.textContent = now.file;
	if (bar.previewFile) bar.previewFile.textContent = now.file;
	bar.state.textContent = now.state;
	showProblems(bar, problems, notes);
	if (bar.open === 'problems' && !listed) close(bar, false);
	announce(bar, listed ? text : 'Ready');
}

function create(options) {
	const bar = {
		options: options,
		open: null,
		opener: null,
		openers: [],
		count: 0,
		shown: '',
		spoken: null,
		timer: 0,
		parts: {},
		labels: {},
		nodes: null,
		element: el('div', { class: 'cfg-result', role: 'region', 'aria-label': 'Result' }),
		panel: el('div', { class: 'cfg-result-panel', id: 'cfg-result-panel', tabindex: '-1', hidden: '' }),
		message: el('span', { class: 'cfg-status', role: 'status' }),
		announcer: el('span', { class: 'visually-hidden', role: 'status' }),
		previewFile: null,
		status: null,
		ready: null,
		file: null,
		state: null,
	};
	bar.panel.setAttribute('role', 'group');
	bar.labels = {
		problems: () => (bar.count ? 'Problems' : 'Notes'),
		preview: () => options.previewLabel,
		more: () => 'More actions',
	};
	return bar;
}

/**
 * Puts the bar in the place of `mount`.
 *
 * @param {Element} mount
 * @param {{ download: () => void, reveal?: () => void, downloadLabel?: string, preview?: Node[], previewLabel?: string,
 *   note?: string, actions?: [string, () => void][] }} options
 *   `reveal` shows the problems at their fields, when the user asks for them;
 *   `actions` are the secondary buttons beside the preview button
 */
function resultBar(mount, options) {
	const bar = create(options);
	panelParts(bar);
	const rowElement = row(bar);
	bar.element.append(bar.panel, rowElement, bar.announcer);
	setExpanded(bar);
	mount.replaceWith(bar.element);
	watch(bar);
	measure(rowElement);
	return { element: bar.element, message: bar.message, update: (now) => update(bar, now) };
}

export { goTo, resultBar };
