/* openLitfass config: the page Theme. A light and a dark value for every
   colour role of the core (assets/themetokens.js), a preview of the
   interface in both modes (assets/themepreview.js), the contrast of its
   text and background pairs, and the resulting site/css/theme.css
   (assets/theme.js). The roles are those of the current format, so the page
   only shows the colours of an instance that keeps an older one. */
import { parse, toHex } from './colour.js';
import { downloadBlob, downloadZip } from './downloads.js';
import { button, el } from './elements.js';
import { createForm } from './form/form.js';
import { idOf } from './form/frame.js';
import { labelOf as fieldLabel } from './form/wording.js';
import { actionButton, focusAction, keepingFocus, noticeNode } from './notice.js';
import { resultBar } from './resultbar.js';
import { fileState } from './resulttext.js';
import { pageSchema } from './schema/pagekinds.js';
import { CURRENT } from './schema/versions.js';
import { t } from './texts/t.js';
import * as T from './theme.js';
import { preview, span } from './themepreview.js';
import { labelOf, MODES } from './themetokens.js';
import * as WS from './workspace.js';

const DRAFT_KEY = 'ol-config-draft:theme';
const MODE_NAME = { light: 'light mode', dark: 'dark mode' };

const schema = pageSchema('theme');

const noValues = () => ({ light: {}, dark: {} });

/* ---------- the inputs ---------- */

/* one colour of one mode: picker, text field, reset button and note.
   described: its field in the schema; form: the state of the page (see
   setUp). Returns the field and its element. */
function control(token, mode, described, form) {
	const id = idOf(described.path);
	const what = `${labelOf(token)}, ${MODE_NAME[mode]}`;
	const picker = el('input', { type: 'color', class: 'cfg-colour', 'aria-label': `Pick: ${what}` });
	const text = el('input', {
		type: 'text',
		id: id,
		name: described.path,
		'aria-label': what,
		'aria-describedby': `${id}-note`,
		autocomplete: 'off',
		spellcheck: 'false',
	});
	const reset = button(
		'×',
		() => {
			delete form.state.values[mode][token];
			text.value = '';
			text.focus();
			form.changed();
		},
		'cfg-link cfg-theme-reset',
	);
	reset.setAttribute('aria-label', `Back to the default: ${what}`);
	reset.title = 'Back to the default';
	text.readOnly = form.readOnly;
	picker.disabled = form.readOnly;
	reset.disabled = form.readOnly;
	const note = el('div', { class: 'cfg-theme-note', id: `${id}-note` });
	const field = { token: token, mode: mode, picker: picker, text: text, reset: reset, note: note, invalid: false };
	listen(field, form);
	const element = el('div', { class: 'cfg-theme-control' }, [
		span('cfg-theme-mode', fieldLabel(described)),
		el('div', { class: 'cfg-inline' }, [picker, text, reset]),
		note,
	]);
	return { field: field, element: element };
}

/* typing and picking set the colour of a field */
function listen(field, form) {
	const { token, mode, picker, text } = field;
	text.addEventListener('input', () => {
		const value = text.value.trim();
		field.invalid = !!value && !parse(value);
		if (value && !field.invalid) form.state.values[mode][token] = value;
		else delete form.state.values[mode][token];
		form.changed();
	});
	picker.addEventListener('input', () => {
		// the picker knows no transparency; the role keeps the one it has
		const old = field.colour || { a: 1 };
		text.value = toHex(Object.assign(parse(picker.value), { a: old.a }), true);
		field.invalid = false;
		form.state.values[mode][token] = text.value;
		form.changed();
	});
}

/* the widget of a role: its two fields, which are added to form.rows */
function roleWidget(token, described, form) {
	const controls = MODES.map((mode) => control(token, mode, described.fields[mode], form));
	const fields = controls.map((c) => c.field);
	form.rows.push(...fields);
	return {
		element: el(
			'div',
			{ class: 'cfg-theme-row' },
			controls.map((c) => c.element),
		),
		get: () => ({ [token]: Object.fromEntries(fields.map(({ mode, text }) => [mode, text.value.trim()])) }),
		set(values) {
			fields.forEach((field) => {
				field.text.value = values[token]?.[field.mode] || '';
				field.invalid = false;
			});
		},
		find: (path) => fields.find(({ text }) => text.name === path)?.text,
	};
}

/* the fields of all roles in their sections */
function roleForm(form) {
	const tokens = Object.keys(schema.root.fields);
	const widgets = tokens.map((token) => [token, (fields) => roleWidget(token, fields[token], form)]);
	const fields = createForm(schema, { widgets: Object.fromEntries(widgets), level: 3 });
	fields.element.classList.add('cfg-theme-fields');
	return fields;
}

/* fills the text fields from the state (after loading or a reset) */
function fill(form) {
	const { light, dark } = form.state.values;
	form.fields.load(
		Object.fromEntries(
			Object.keys(schema.root.fields).map((token) => [token, { light: light[token], dark: dark[token] }]),
		),
	);
}

function take(form, css) {
	form.state = T.split(css);
	fill(form);
}

/* read-only, the file is the one of the instance, untouched */
const themeCss = (form) => (form.readOnly ? WS.text(T.FILE) || '' : T.join(form.state.rest, form.state.values));

/* ---------- the result: theme.css and what can be done with it ---------- */

function importInput(form) {
	const input = el('input', { type: 'file', accept: '.css,text/css', hidden: '', 'aria-label': 'Import a theme.css' });
	input.addEventListener('change', () => {
		const file = input.files[0];
		input.value = '';
		if (!file) return;
		file.text().then((text) => {
			if (form.bound && !window.confirm(`Replace ${T.FILE} of the loaded instance with ${file.name}?`)) return;
			take(form, text);
			form.status.textContent = `Loaded ${file.name}.`;
			form.changed();
		});
	});
	return input;
}

/* the two actions that replace the colours of the page */
const fileButtons = (form) => [
	button('Import a theme.css…', () => form.fileInput.click()),
	' ',
	button('Start over', () => startOver(form)),
];

function download(form) {
	if (form.readOnly && !form.bound) {
		form.status.textContent = `The instance has no ${T.FILE}.`;
		return;
	}
	downloadBlob(new Blob([themeCss(form)], { type: 'text/css;charset=utf-8' }), 'theme.css');
	form.status.textContent = 'Downloaded theme.css; put it into site/css/.';
}

function copy(form) {
	const failed = () => {
		form.status.textContent = 'Copying failed; select the text and copy it by hand.';
	};
	if (!navigator.clipboard) failed();
	else
		navigator.clipboard.writeText(themeCss(form)).then(() => {
			form.status.textContent = 'Copied to the clipboard.';
		}, failed);
}

function startOver(form) {
	const question = form.bound
		? `Remove all colours set here from ${T.FILE} of the loaded instance? The rest of the file stays.`
		: `Clear all colours of this page${form.state.rest.trim() ? ' and the imported theme.css' : ''}?`;
	if (!window.confirm(question)) return;
	form.state = { rest: form.bound ? form.state.rest : '', values: noValues() };
	fill(form);
	form.status.textContent = 'All colours are back to the default.';
	form.changed();
}

/* puts the result bar in the place of [data-cfg-theme-output] */
function attachBar(mount, form) {
	form.result = resultBar(mount, {
		download: () => download(form),
		preview: [el('pre', { tabindex: '0', 'aria-label': 'CSS' }, [form.code])],
		previewLabel: 'Show CSS',
		actions: [['Copy', () => copy(form)]],
	});
	form.status = form.result.message;
	form.result.element.after(form.fileInput);
}

/* the fields that take no colour and the colour pairs with too little
   contrast, each with the field to correct */
function problemsOf(form, pairs) {
	const fieldOf = (token, mode) => form.rows.find((f) => f.token === token && f.mode === mode)?.text;
	const invalid = form.rows
		.filter((f) => f.invalid)
		.map((f) => ({
			text: t('problem.theme-colour', { label: labelOf(f.token), mode: MODE_NAME[f.mode] }),
			field: f.text,
		}));
	const failing = pairs.flatMap((pair) =>
		MODES.filter((mode) => !pair[mode].ok).map((mode) => {
			const ratio = pair[mode].ratio === null ? 'unknown contrast' : T.ratioText(pair[mode].ratio);
			return {
				text: t('problem.theme-contrast', {
					label: labelOf(pair.fg),
					ground: labelOf(pair.on),
					mode: MODE_NAME[mode],
					ratio,
					min: pair.min,
				}),
				field: fieldOf(pair.fg, mode),
			};
		}),
	);
	return invalid.concat(failing);
}

/* ---------- saving ---------- */

/* into the loaded instance if the page edits its theme.css, else as a
   draft in this browser */
function save(form) {
	clearTimeout(form.saveTimer);
	if (!form.unsaved) return;
	form.unsaved = false;
	try {
		// a theme.css the instance lacks is added as soon as there is one to add
		if (!form.bound && WS.active() && !WS.has(T.FILE) && themeCss(form).trim()) form.bound = true;
		if (form.bound) WS.saveText(T.FILE, themeCss(form));
		else localStorage.setItem(DRAFT_KEY, JSON.stringify(form.state));
	} catch (e) {
		form.status.textContent = `Not saved: ${e.message}`;
	}
	if (barState(form) !== form.barState) {
		renderBar(form);
		render(form);
	}
}

/* what the bar depends on */
const barState = (form) => `${form.bound} ${WS.canDiscard(T.FILE)}`;

/* shows what happened with "Undo" and moves the focus there */
function announce(form, notice) {
	form.notice = notice;
	form.status.textContent = notice.text;
	renderBar(form);
	focusAction(form.bar, 'undo');
}

/* shows theme.css as the instance has it now, or nothing */
function show(form, bound) {
	clearTimeout(form.saveTimer);
	form.unsaved = false;
	form.bound = bound;
	if (bound) take(form, WS.text(T.FILE));
	else {
		form.state = { rest: '', values: noValues() };
		fill(form);
	}
	render(form);
}

function removeTheme(form) {
	clearTimeout(form.saveTimer);
	const undo = WS.removeWithUndo([T.FILE]);
	show(form, false);
	announce(form, {
		text: `Removed ${T.FILE} from the instance.`,
		undo: () => {
			if (undo().length) {
				form.status.textContent = `${T.FILE} exists again in the instance; nothing was undone.`;
				return;
			}
			form.notice = null;
			show(form, true);
			form.status.textContent = `${T.FILE} is back in the instance.`;
			renderBar(form);
			focusAction(form.bar, 'remove');
		},
	});
}

function discardTheme(form) {
	save(form);
	const discarded = WS.discard(T.FILE);
	if (!discarded) return;
	show(form, true);
	announce(form, {
		text: `Discarded the changes to ${T.FILE}.`,
		untilEdit: true,
		undo: () => {
			discarded.undo();
			form.notice = null;
			show(form, true);
			form.status.textContent = `The changes to ${T.FILE} are back.`;
			renderBar(form);
			focusAction(form.bar, 'discard');
		},
	});
}

/* what the page starts with: the theme of the loaded instance or the draft.
   Read-only, the old names of the colours are read as the update would write
   them, so that the page shows the colours the instance has. */
function load(form) {
	if (form.readOnly) {
		form.bound = WS.has(T.FILE);
		take(form, WS.migration()?.theme || '');
		return;
	}
	if (WS.active() && WS.has(T.FILE)) {
		form.bound = true;
		take(form, WS.text(T.FILE));
		return;
	}
	try {
		const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
		if (draft && typeof draft.rest === 'string' && draft.values?.light && draft.values.dark) form.state = draft;
	} catch {}
	fill(form);
}

/* the line above the form: which theme.css the page edits */
function renderBar(form) {
	const { bar } = form;
	form.barState = barState(form);
	keepingFocus(bar, () => fillBar(form));
}

/* theme.css of the loaded instance and what can be done with it */
function instanceNodes(form) {
	const name = `“${WS.instanceName()}”`;
	if (!form.bound) return [`The instance ${name} has no ${T.FILE} yet; it is added once you set a colour. `];
	const nodes = [
		`Editing ${T.FILE} of the instance ${name}; changes are kept in this browser. `,
		actionButton('remove', 'Remove theme.css from the instance', () => removeTheme(form), 'cfg-link cfg-danger'),
	];
	if (WS.canDiscard(T.FILE)) {
		nodes.push(
			' ',
			actionButton('discard', 'Discard changes', () => discardTheme(form)),
		);
	}
	return nodes;
}

/* why the colours cannot be edited, and the way out */
function readOnlyNodes() {
	return [
		el('strong', { text: 'The colours are read-only.' }),
		` The instance “${WS.instanceName()}” keeps an older format: ${WS.schema().label}. This page only knows the colour names of openLitfass ${CURRENT}; ${T.FILE} stays as it is. To edit the colours, `,
		el('a', { href: '.', text: 'update the format on the start page' }),
		'.',
	];
}

function fillBar(form) {
	const { bar } = form;
	bar.textContent = '';
	bar.classList.add('cfg-import');
	if (form.readOnly) {
		bar.append(...readOnlyNodes());
		return;
	}
	if (form.notice) bar.append(noticeNode(form.notice));
	if (!WS.active()) {
		bar.append(
			...fileButtons(form),
			' The page starts with the core’s default colours.Your input is kept in this browser. To edit the theme of your instance, ',
			el('a', { href: '.', text: 'load it on the start page' }),
			'.',
		);
		return;
	}
	bar.append(
		...instanceNodes(form),
		' ',
		...fileButtons(form),
		' ',
		button('Download all (ZIP)', () => {
			save(form);
			downloadZip(form.status);
		}),
		' ',
		el('a', { href: '.', text: 'Overview' }),
	);
}

/* ---------- showing the state ---------- */

function resultCell(pair, mode) {
	const r = pair[mode];
	if (r.ratio === null) return el('td', { text: 'unknown' });
	const sample = span('cfg-theme-sample', pair.min < 4.5 ? '●' : 'Aa');
	sample.setAttribute('aria-hidden', 'true');
	sample.style.color = toHex(r.fg, true);
	sample.style.background = toHex(r.bg);
	return el('td', { class: r.ok ? '' : 'cfg-theme-fail' }, [
		sample,
		` ${T.ratioText(r.ratio)}${r.ok ? '' : ' too low'}`,
	]);
}

function contrastTable(pairs) {
	const head = ['Colour', 'On', 'Needs', 'Light', 'Dark'].map((t) => el('th', { scope: 'col', text: t }));
	const rows = pairs.map((pair) =>
		el('tr', {}, [
			el('td', { text: labelOf(pair.fg) }),
			el('td', { text: labelOf(pair.on) }),
			el('td', { text: `${pair.min}:1` }),
			resultCell(pair, 'light'),
			resultCell(pair, 'dark'),
		]),
	);
	return el('div', { class: 'cfg-list' }, [
		el('table', {}, [el('thead', {}, [el('tr', {}, head)]), el('tbody', {}, rows)]),
	]);
}

function setText(node, text) {
	if (node.textContent !== text) node.textContent = text;
}

function showPreviews(previews, set) {
	MODES.forEach((mode) =>
		Object.keys(set[mode]).forEach((name) => {
			const c = set[mode][name];
			if (c) previews[mode].style.setProperty(name, toHex(c, true));
			else previews[mode].style.removeProperty(name);
		}),
	);
}

/* the picker, placeholder, reset button and note of one field */
function showField(field, colour, form, report) {
	field.colour = colour;
	if (colour) {
		const hex = toHex(colour);
		if (field.picker.value !== hex) field.picker.value = hex;
		field.text.placeholder = toHex(colour, true).toUpperCase();
	} else {
		field.text.placeholder = '';
	}
	field.reset.hidden = !field.text.value;
	field.text.setAttribute('aria-invalid', String(field.invalid));
	setText(field.note, T.fieldNotes(field, form.state.values, report).join('\n'));
}

function render(form) {
	const set = T.colours(form.state.rest, form.state.values);
	const plain = T.colours(form.state.rest, noValues());
	const report = { pairs: T.pairs(set), before: T.pairs(plain), close: T.closeStates(set) };
	showPreviews(form.previews, set);
	form.rows.forEach((field) => showField(field, set[field.mode][field.token], form, report));
	form.fields.update();
	const summary = T.summary(report.pairs, report.before);
	setText(form.summary, summary.text);
	form.summary.classList.toggle('cfg-theme-bad', summary.count > 0);
	form.table.textContent = '';
	form.table.appendChild(contrastTable(report.pairs));
	form.code.textContent = themeCss(form) || '/* nothing set: the core’s default colours apply */\n';
	form.result.update({
		// what cannot be corrected here is no problem of the form
		problems: form.readOnly ? [] : problemsOf(form, report.pairs),
		file: T.FILE,
		state: form.readOnly ? 'read-only' : fileState({ instance: !!WS.active(), saved: form.bound }),
	});
}

/* ---------- the page ---------- */

/* the state of the page, which the functions above work on.
   rest: theme.css without the form's block; values: the chosen colours;
   bound: the page edits the theme.css of the loaded instance;
   readOnly: the loaded instance has an older format */
function newForm(table) {
	const form = {
		state: { rest: '', values: noValues() },
		bound: false,
		readOnly: WS.isOlder(),
		unsaved: false,
		saveTimer: null,
		/* the form of all roles, set by setUp, and its fields: one per role and mode */
		fields: null,
		rows: [],
		previews: { light: preview(MODE_NAME.light), dark: preview(MODE_NAME.dark) },
		summary: el('p', { class: 'cfg-theme-summary' }),
		table: table,
		code: el('code'),
		/* the bar and its message line, set by attachBar */
		result: null,
		status: null,
		fileInput: null,
		changed: null,
		/* the line above the form and what it last showed */
		bar: null,
		barState: '',
		notice: null,
	};
	let frame = 0;
	form.changed = () => {
		form.unsaved = true;
		if (form.notice?.untilEdit) {
			form.notice = null;
			renderBar(form);
		}
		clearTimeout(form.saveTimer);
		form.saveTimer = setTimeout(() => save(form), 250);
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => render(form));
	};
	form.fileInput = importInput(form);
	return form;
}

function previewColumn(form) {
	return el('div', { class: 'cfg-theme-side' }, [
		form.summary,
		el(
			'div',
			{ class: 'cfg-theme-previews' },
			MODES.map((mode) =>
				el('div', {}, [
					el('div', { class: 'cfg-theme-mode-title', 'aria-hidden': 'true', text: t(`theme.mode.${mode}.label`) }),
					form.previews[mode],
				]),
			),
		),
	]);
}

function setUp(box) {
	const main = box.closest('main');
	const bar = main.querySelector('[data-cfg-theme-bar]');
	const form = newForm(main.querySelector('[data-cfg-theme-contrast]'));
	form.bar = bar;
	form.fields = roleForm(form);
	box.append(previewColumn(form), form.fields.element);
	attachBar(main.querySelector('[data-cfg-theme-output]'), form);
	window.addEventListener('pagehide', () => save(form));
	load(form);
	render(form);
	renderBar(form);
}

/* sets up the theme form, if the rendered page has its box */
export function setUpThemePage(main) {
	const box = main.querySelector('[data-cfg-theme]');
	if (box) setUp(box);
}
