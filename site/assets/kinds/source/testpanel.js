/* openLitfass config: the source page: the test mode. */
import * as CORE from '../../corecheck.js';
import { button, el } from '../../elements.js';
import * as SOURCE_TEST from '../../sourcetest.js';
import { short } from '../../strings.js';
import * as WS from '../../workspace.js';
import { table, testEventCells } from './testrows.js';

/* ---------- the test mode: the source as built above, run against a
   pasted sample (assets/sourcetest.js) ---------- */

const SAMPLE_KEY = 'ol-config-sample';
const SAMPLE_HINTS = {
	html: 'The page source (in the browser: View page source), from <!doctype html> to </html>.',
	json: 'The JSON response, e.g. from the network tab of the browser’s developer tools.',
	rss: 'The feed, from <?xml …?> to </rss>.',
	ical: 'The calendar file, from BEGIN:VCALENDAR to END:VCALENDAR.',
	wcs: 'The test mode doesn’t cover WCS sources.',
	openlitfass: 'The test mode doesn’t cover openLitfass sources.',
};
const MAX_TEST_ROWS = 100;

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
function sourceTestPanel(ctx) {
	const box = ctx.main.querySelector('[data-cfg-sourcetest]');
	if (!box) return null;
	const area = el('textarea', {
		id: 'cfg-sample',
		rows: '10',
		spellcheck: 'false',
		autocomplete: 'off',
		wrap: 'off',
		'aria-describedby': 'cfg-sample-hint',
	});
	const hint = el('small', { class: 'cfg-hint', id: 'cfg-sample-hint' });
	const fileInput = el('input', { type: 'file', hidden: '', accept: '.html,.htm,.json,.xml,.rss,.atom,.ics,.txt' });
	const output = el('div', { class: 'cfg-test-output', 'aria-live': 'polite' });
	let config = null;
	let timer = null;
	try {
		area.value = sessionStorage.getItem(SAMPLE_KEY) || '';
	} catch {}

	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	function render() {
		timer = null;
		output.textContent = '';
		const sample = area.value;
		if (!config) return;
		hint.textContent = `${SAMPLE_HINTS[config.type] || 'What the source’s URL returns.'} Kept in this browser tab only.`;
		// a source the instance does not load has no events to preview
		const refused = CORE.source(config, {
			presets: ctx.presetsLoaded && Object.keys(ctx.presets).length ? ctx.presets : undefined,
		});
		if (refused.length) {
			output.appendChild(
				el('div', { class: 'cfg-test-error', role: 'alert' }, [
					el('strong', { text: 'An instance would skip this source, so there is nothing to preview:' }),
					el(
						'ul',
						{},
						refused.map((text) => el('li', { text: `${text}.` })),
					),
				]),
			);
			return;
		}
		if (!sample.trim()) {
			output.appendChild(el('p', { class: 'cfg-empty', text: 'No sample yet: paste one above.' }));
			return;
		}
		const instance = WS.get('instance.json') || {};
		const result = SOURCE_TEST.run(config, sample, { tz: instance.timezone || undefined, presets: ctx.presets });
		if (result.error) {
			output.appendChild(
				el('p', { class: 'cfg-test-error', role: 'alert' }, [
					el('strong', { text: 'The core would stop here: ' }),
					result.error,
				]),
			);
		}
		if (result.warnings.length)
			output.appendChild(
				el(
					'ul',
					{ class: 'cfg-warnings' },
					result.warnings.map((w) => el('li', { text: w })),
				),
			);
		if (result.error) return;
		const rows = result.rows;
		const dropped = rows.filter((r) => r.dropped).length;
		const noted = rows.filter((r) => r.notes.length).length;
		output.appendChild(
			el('p', {
				class: 'cfg-test-summary',
				text:
					rows.length +
					(rows.length === 1 ? ' event' : ' events') +
					' from the sample: ' +
					(rows.length - dropped) +
					' kept, ' +
					dropped +
					' dropped by the filters' +
					(noted ? `; ${noted} with notes on the mapping` : '') +
					'.',
			}),
		);
		if (!rows.length) return;
		const shown = rows.slice(0, MAX_TEST_ROWS);
		if (result.columns?.length) {
			output.appendChild(el('h4', { text: 'Values per item' }));
			output.appendChild(
				el('p', {
					class: 'cfg-hint',
					text: 'What the values from the page read from each event container; the field mapping refers to them by name.',
				}),
			);
			output.appendChild(
				table(
					['#'].concat(result.columns),
					shown.map((r, k) => [String(k + 1)].concat(result.columns.map((c) => short(r.item[c], 120)))),
				),
			);
		}
		output.appendChild(el('h4', { text: 'Events' }));
		output.appendChild(
			table(
				['#', 'Status', 'Date', 'Time', 'Title', 'Category', 'Location', 'Price', 'Attributes', ''],
				shown.map(testEventCells),
				'cfg-test-events',
			),
		);
		if (rows.length > shown.length)
			output.appendChild(
				el('p', { class: 'cfg-hint', text: `Showing the first ${shown.length} of ${rows.length} events.` }),
			);
	}

	function schedule() {
		if (timer) clearTimeout(timer);
		timer = setTimeout(render, 300);
	}

	function sampleChanged(event) {
		if (event) event.stopPropagation();
		try {
			sessionStorage.setItem(SAMPLE_KEY, area.value.length < 2000000 ? area.value : '');
		} catch {}
		schedule();
	}

	area.addEventListener('input', sampleChanged);
	area.addEventListener('change', (event) => event.stopPropagation());
	fileInput.addEventListener('change', (event) => {
		event.stopPropagation();
		const file = fileInput.files[0];
		if (!file) return;
		file.text().then((text) => {
			area.value = text.replace(/^﻿/, '');
			sampleChanged();
		});
		fileInput.value = '';
	});
	box.classList.add('cfg-test');
	box.appendChild(el('label', { for: 'cfg-sample', text: 'Sample' }));
	box.appendChild(area);
	box.appendChild(hint);
	box.appendChild(
		el('p', { class: 'cfg-actions' }, [
			button('Load a file…', () => fileInput.click()),
			button('Clear', () => {
				area.value = '';
				sampleChanged();
			}),
		]),
	);
	box.appendChild(fileInput);
	box.appendChild(output);
	return {
		update: (obj) => {
			config = obj;
			schedule();
		},
	};
}

export { sourceTestPanel };
