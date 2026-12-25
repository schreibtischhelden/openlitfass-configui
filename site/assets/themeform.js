/* openLitfass config: the page Theme. A light and a dark value for every
   colour role of the core (assets/theme.js), a preview of the interface in
   both modes, the contrast of its text and background pairs, and the
   resulting site/css/theme.css. */
import { downloadBlob, downloadZip } from './downloads.js';
import { button, el } from './elements.js';
import * as T from './theme.js';
import * as WS from './workspace.js';

const DRAFT_KEY = 'ol-config-draft:theme';
const MODE_NAME = { light: 'light mode', dark: 'dark mode' };
const MODE_LABEL = { light: 'Light', dark: 'Dark' };

/* cut off, not rounded: 4.496 must not read as 4.5 */
const ratioText = (ratio) => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;

const span = (cls, children) => el('span', { class: cls }, [].concat(children || []));

/* ---------- the preview: pieces of the core's interface ---------- */

// biome-ignore lint/complexity/useMaxParams: shortened in #115
function eventCard(cls, time, badge, category, title, place, star) {
	return el('div', { class: `olp-card ${cls}` }, [
		span('olp-time', time),
		el('div', { class: 'olp-body' }, [
			el(
				'div',
				{ class: 'olp-badges' },
				(badge ? [span(`olp-badge olp-badge-${badge[0]}`, badge[1])] : []).concat([span('olp-category', category)]),
			),
			el('div', { class: 'olp-title', text: title }),
			el('div', { class: 'olp-meta', text: place }),
		]),
		span(`olp-star${star ? ' olp-star-on' : ''}`, star ? '★' : '☆'),
	]);
}

/* A picture, not a working interface: one image for assistive technology,
   nothing in it takes the focus. The table below has its content. */
function preview(mode) {
	return el(
		'div',
		{
			class: 'cfg-theme-preview',
			role: 'img',
			'aria-label': `Preview of the calendar in ${MODE_NAME[mode]}; the contrast table lists its colours.`,
		},
		[
			el('div', { class: 'olp-header' }, [
				el('div', { class: 'olp-name' }, [span('', 'Calendar'), span('olp-hover', '☰')]),
				el('div', { class: 'olp-search' }, [span('', 'Search events'), span('olp-clear', '×')]),
			]),
			el('div', { class: 'olp-page' }, [
				el('div', { class: 'olp-chips' }, [
					span('olp-chip olp-chip-on', '✓ Music'),
					span('olp-chip olp-chip-included', 'Concert'),
					span('olp-chip', 'Theatre'),
					span('olp-count', '2'),
				]),
				el('div', { class: 'olp-day', text: 'Saturday, 9 May' }),
				eventCard('olp-ended', '11:00', ['ended', 'Ended'], 'Family', 'Puppet matinee', 'Library · free', true),
				eventCard('', '19:30', null, 'Concert', 'An evening of chamber music', 'Town hall · €12', true),
				eventCard('olp-running', '18:00', ['success', 'Running'], 'Market', 'Night market', 'Old square · free', false),
				eventCard('', '20:00', ['danger', 'Sold out'], 'Theatre', 'The open window', 'Small stage · €18', false),
				eventCard(
					'olp-cancelled',
					'21:00',
					['danger', 'Cancelled'],
					'Film',
					'Open-air cinema',
					'City park · €8',
					false,
				),
				el('div', { class: 'olp-notice', text: 'This event has been cancelled.' }),
				el('div', { class: 'olp-buttons' }, [
					span('olp-button olp-button-main', 'Save event'),
					span('olp-button olp-focus', 'Share'),
					span('olp-link', 'Event page'),
					span('olp-button olp-disabled', 'Previous'),
				]),
				el('div', { class: 'olp-extras' }, [
					span('olp-pin', ''),
					span('olp-popup', 'Shadow'),
					span('olp-backdrop', span('olp-popup olp-popup-strong', 'Dialog')),
				]),
			]),
		],
	);
}

/* ---------- the page ---------- */

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: shortened in #115
function setUp(box) {
	const main = box.closest('main');
	const bar = main.querySelector('[data-cfg-theme-bar]');
	const table = main.querySelector('[data-cfg-theme-contrast]');
	const out = main.querySelector('[data-cfg-theme-output]');
	/* rest: theme.css without the form's block; values: the chosen colours */
	let state = { rest: '', values: { light: {}, dark: {} } };
	let bound = false;
	let saveTimer = null;
	let unsaved = false;
	const rows = [];

	const css = () => T.join(state.rest, state.values);

	/* ----- the inputs ----- */

	function control(role, mode) {
		const id = `cfg-theme-${mode}${role.token}`;
		const what = `${role.label}, ${MODE_NAME[mode]}`;
		const picker = el('input', { type: 'color', class: 'cfg-colour', 'aria-label': `Pick: ${what}` });
		const text = el('input', {
			type: 'text',
			id: id,
			'aria-label': what,
			'aria-describedby': `${id}-note`,
			autocomplete: 'off',
			spellcheck: 'false',
		});
		const reset = button(
			'×',
			() => {
				delete state.values[mode][role.token];
				text.value = '';
				text.focus();
				changed();
			},
			'cfg-link cfg-theme-reset',
		);
		reset.setAttribute('aria-label', `Back to the default: ${what}`);
		reset.title = 'Back to the default';
		const note = el('div', { class: 'cfg-theme-note', id: `${id}-note` });
		const c = { role: role, mode: mode, picker: picker, text: text, reset: reset, note: note, invalid: false };
		text.addEventListener('input', () => {
			const value = text.value.trim();
			c.invalid = !!value && !T.parse(value);
			if (value && !c.invalid) state.values[mode][role.token] = value;
			else delete state.values[mode][role.token];
			changed();
		});
		picker.addEventListener('input', () => {
			// the picker knows no transparency; the role keeps the one it has
			const old = c.colour || { a: 1 };
			text.value = T.toHex(Object.assign(T.parse(picker.value), { a: old.a }), true);
			c.invalid = false;
			state.values[mode][role.token] = text.value;
			changed();
		});
		rows.push(c);
		return el('div', { class: 'cfg-theme-control' }, [
			span('cfg-theme-mode', MODE_LABEL[mode]),
			el('div', { class: 'cfg-inline' }, [picker, text, reset]),
			note,
		]);
	}

	const fields = el(
		'div',
		{ class: 'cfg-theme-fields' },
		T.ROLES.map((group, i) =>
			el(
				'section',
				{ 'aria-labelledby': `cfg-theme-group-${i}` },
				[el('h3', { id: `cfg-theme-group-${i}`, text: group.group })].concat(
					group.items.map((role) =>
						el('div', { class: 'cfg-theme-row', role: 'group', 'aria-label': role.label }, [
							el(
								'div',
								{ class: 'cfg-theme-label' },
								[el('strong', { text: role.label })].concat(
									role.hint ? [el('small', { class: 'cfg-hint', text: role.hint })] : [],
								),
							),
							control(role, 'light'),
							control(role, 'dark'),
						]),
					),
				),
			),
		),
	);

	const previews = { light: preview('light'), dark: preview('dark') };
	const summary = el('p', { class: 'cfg-theme-summary', role: 'status' });
	box.append(
		el('div', { class: 'cfg-theme-side' }, [
			summary,
			el(
				'div',
				{ class: 'cfg-theme-previews' },
				T.MODES.map((mode) =>
					el('div', {}, [
						el('div', { class: 'cfg-theme-mode-title', 'aria-hidden': 'true', text: MODE_LABEL[mode] }),
						previews[mode],
					]),
				),
			),
		]),
		fields,
	);

	/* fills the text fields from the state (after loading or a reset) */
	function fill() {
		rows.forEach((c) => {
			c.text.value = state.values[c.mode][c.role.token] || '';
			c.invalid = false;
		});
	}

	/* ----- result ----- */

	const code = el('code');
	const status = el('span', { class: 'cfg-status', role: 'status' });
	const fileInput = el('input', {
		type: 'file',
		accept: '.css,text/css',
		hidden: '',
		'aria-label': 'Import a theme.css',
	});
	fileInput.addEventListener('change', () => {
		const file = fileInput.files[0];
		fileInput.value = '';
		if (!file) return;
		file.text().then((text) => {
			if (bound && !window.confirm(`Replace ${T.FILE} of the loaded instance with ${file.name}?`)) return;
			take(text);
			status.textContent = `Loaded ${file.name}.`;
			changed();
		});
	});
	const importButton = () => button('Import a theme.css…', () => fileInput.click());
	out.classList.add('cfg-output');
	out.append(
		el('p', { class: 'cfg-file' }, ['File: ', el('code', { text: T.FILE })]),
		el('pre', {}, [code]),
		el('div', { class: 'cfg-actions' }, [
			button(
				'Download',
				() => {
					downloadBlob(new Blob([css()], { type: 'text/css;charset=utf-8' }), 'theme.css');
					status.textContent = 'Downloaded theme.css; put it into site/css/.';
				},
				'cfg-button cfg-primary',
			),
			button('Copy', () => {
				const failed = () => {
					status.textContent = 'Copying failed; select the text and copy it by hand.';
				};
				if (!navigator.clipboard) failed();
				else
					navigator.clipboard.writeText(css()).then(() => {
						status.textContent = 'Copied to the clipboard.';
					}, failed);
			}),
			importButton(),
			button('Start over', () => {
				if (
					!window.confirm(
						bound
							? `Remove all colours set here from ${T.FILE} of the loaded instance? The rest of the file stays.`
							: `Clear all colours of this page${state.rest.trim() ? ' and the imported theme.css' : ''}?`,
					)
				)
					return;
				state = { rest: bound ? state.rest : '', values: { light: {}, dark: {} } };
				fill();
				status.textContent = 'All colours are back to the default.';
				changed();
			}),
			status,
			fileInput,
		]),
	);

	/* ----- saving ----- */

	function save() {
		clearTimeout(saveTimer);
		if (!unsaved) return;
		unsaved = false;
		try {
			if (bound) WS.saveText(T.FILE, css());
			else localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
		} catch (e) {
			status.textContent = `Not saved: ${e.message}`;
		}
	}
	window.addEventListener('pagehide', save);

	function take(text) {
		state = T.split(text);
		fill();
	}

	function renderBar() {
		bar.textContent = '';
		bar.classList.add('cfg-import');
		if (!WS.active()) {
			bar.append(
				importButton(),
				' or start with the core’s default colours. Your input is kept in this browser. To edit the theme of your instance, ',
				el('a', { href: '.', text: 'load it on the start page' }),
				'.',
			);
			return;
		}
		const name = `“${WS.instanceName()}”`;
		if (bound) {
			bar.append(`Editing ${T.FILE} of the loaded instance ${name}; changes are saved there. `);
		} else {
			bar.append(
				`The loaded instance ${name} has no ${T.FILE} yet. `,
				button('Add this one', () => {
					bound = true;
					WS.saveText(T.FILE, css());
					status.textContent = `Added ${T.FILE} to the loaded instance.`;
					renderBar();
				}),
			);
		}
		bar.append(
			' ',
			button('Download all (ZIP)', () => {
				save();
				downloadZip(status);
			}),
			' ',
			el('a', { href: '.', text: 'Overview' }),
		);
	}

	/* ----- showing the state ----- */

	/* "3.90:1 on Page background; text needs 4.5:1", for one field */
	function notesFor(c, pairs, before, close) {
		const token = c.role.token;
		const chosen = token in state.values[c.mode] || (c.mode === 'dark' && token in state.values.light);
		const notes = [];
		if (c.invalid) return ['This is not a colour; the default is used. Write #2F3E4E or rgb(47 62 78 / 0.5).'];
		pairs.forEach((pair, i) => {
			const result = pair[c.mode];
			// at the text's field; at the ground's only if it was chosen
			const isText = pair.fg === token;
			if (result.ok || !(isText || (chosen && T.groundTokens(pair.on).indexOf(token) >= 0))) return;
			notes.push(
				ratioText(result.ratio) +
					' ' +
					(isText ? `on “${T.labelOf(pair.on)}”` : `under “${T.labelOf(pair.fg)}”`) +
					', needs ' +
					pair.min +
					':1' +
					(before[i][c.mode].ratio === result.ratio ? ' (as in the default)' : ''),
			);
		});
		if (token === '--color-accent-500') {
			close
				.filter((hit) => hit.mode === c.mode)
				.forEach((hit) =>
					notes.push(`Close to the state colour “${T.labelOf(hit.state)}”: the two are easily confused.`),
				);
		}
		return notes;
	}

	function result(pair, mode) {
		const r = pair[mode];
		if (r.ratio === null) return el('td', { text: 'unknown' });
		const sample = span('cfg-theme-sample', pair.min < 4.5 ? '●' : 'Aa');
		sample.setAttribute('aria-hidden', 'true');
		sample.style.color = T.toHex(r.fg, true);
		sample.style.background = T.toHex(r.bg);
		return el('td', { class: r.ok ? '' : 'cfg-theme-fail' }, [
			sample,
			` ${ratioText(r.ratio)}${r.ok ? '' : ' too low'}`,
		]);
	}

	function renderTable(pairs) {
		table.textContent = '';
		table.appendChild(
			el('div', { class: 'cfg-list' }, [
				el('table', {}, [
					el('thead', {}, [
						el(
							'tr',
							{},
							['Colour', 'On', 'Needs', 'Light', 'Dark'].map((t) => el('th', { scope: 'col', text: t })),
						),
					]),
					el(
						'tbody',
						{},
						pairs.map((pair) =>
							el('tr', {}, [
								el('td', { text: T.labelOf(pair.fg) }),
								el('td', { text: T.labelOf(pair.on) }),
								el('td', { text: `${pair.min}:1` }),
								result(pair, 'light'),
								result(pair, 'dark'),
							]),
						),
					),
				]),
			]),
		);
	}

	function setText(node, text) {
		if (node.textContent !== text) node.textContent = text;
	}

	function render() {
		const set = T.colours(state.rest, state.values);
		const plain = T.colours(state.rest, { light: {}, dark: {} });
		const pairs = T.pairs(set);
		const before = T.pairs(plain);
		const close = T.closeStates(set);
		T.MODES.forEach((mode) =>
			Object.keys(set[mode]).forEach((name) => {
				const c = set[mode][name];
				if (c) previews[mode].style.setProperty(name, T.toHex(c, true));
				else previews[mode].style.removeProperty(name);
			}),
		);
		rows.forEach((c) => {
			const colour = set[c.mode][c.role.token];
			c.colour = colour;
			if (colour) {
				const hex = T.toHex(colour);
				if (c.picker.value !== hex) c.picker.value = hex;
				c.text.placeholder = T.toHex(colour, true).toUpperCase();
			} else {
				c.text.placeholder = '';
			}
			c.reset.hidden = !c.text.value;
			c.text.setAttribute('aria-invalid', String(c.invalid));
			setText(c.note, notesFor(c, pairs, before, close).join('\n'));
		});
		const failing = (list) => list.reduce((n, pair) => n + T.MODES.filter((mode) => !pair[mode].ok).length, 0);
		const n = failing(pairs);
		const total = pairs.length * T.MODES.length;
		setText(
			summary,
			n
				? '⚠ ' +
						n +
						' of ' +
						total +
						' colour pairs have too little contrast (' +
						failing(before) +
						' without your changes). They are marked in the form and in the contrast table. You can keep them.'
				: `✓ All ${total} colour pairs have enough contrast.`,
		);
		summary.classList.toggle('cfg-theme-bad', n > 0);
		renderTable(pairs);
		code.textContent = css() || '/* nothing set: the core’s default colours apply */\n';
	}

	let frame = 0;
	function changed() {
		unsaved = true;
		clearTimeout(saveTimer);
		saveTimer = setTimeout(save, 250);
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(render);
	}

	/* ----- start ----- */

	if (WS.active() && WS.has(T.FILE)) {
		bound = true;
		take(WS.text(T.FILE));
	} else {
		try {
			const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
			if (draft && typeof draft.rest === 'string' && draft.values?.light && draft.values.dark) state = draft;
		} catch {}
		fill();
	}
	render();
	renderBar();
}

/* sets up the theme form, if the rendered page has its box */
export function setUpThemePage(main) {
	const box = main.querySelector('[data-cfg-theme]');
	if (box) setUp(box);
}
