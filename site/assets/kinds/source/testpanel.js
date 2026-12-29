/* openLitfass config: the source page: the test mode: the source as the
   form builds it, run against a pasted sample (assets/sourcetest.js). */
import * as CORE from '../../corecheck.js';
import { button, el } from '../../elements.js';
import { messageOf } from '../../messages.js';
import * as SOURCE_TEST from '../../sourcetest.js';
import * as WS from '../../workspace.js';
import { presets } from './presets.js';
import { testTables } from './testrows.js';

const SAMPLE_KEY = 'ol-config-sample';
const SAMPLE_HINTS = {
	html: 'The page source (in the browser: View page source), from <!doctype html> to </html>.',
	json: 'The JSON response, e.g. from the network tab of the browser’s developer tools.',
	rss: 'The feed, from <?xml …?> to </rss>.',
	ical: 'The calendar file, from BEGIN:VCALENDAR to END:VCALENDAR.',
	wcs: 'The test mode doesn’t cover WCS sources.',
	openlitfass: 'The test mode doesn’t cover openLitfass sources.',
};
const MAX_SAMPLE_KEPT = 2000000;

/* why an instance would not load the source */
function refusedBox(refused) {
	return el('div', { class: 'cfg-test-error', role: 'alert' }, [
		el('strong', { text: 'An instance would skip this source, so there is nothing to preview:' }),
		el(
			'ul',
			{},
			refused.map((text) => el('li', { text })),
		),
	]);
}

/* what a run against the sample gave: where the core would stop, its
   warnings and the events */
function resultNodes(result) {
	const nodes = [];
	if (result.error) {
		nodes.push(
			el('p', { class: 'cfg-test-error', role: 'alert' }, [
				el('strong', { text: 'The core would stop here: ' }),
				result.error,
			]),
		);
	}
	if (result.warnings.length) {
		nodes.push(
			el(
				'ul',
				{ class: 'cfg-warnings' },
				result.warnings.map((w) => el('li', { text: w })),
			),
		);
	}
	return result.error ? nodes : nodes.concat(testTables(result));
}

function render(panel) {
	panel.timer = null;
	panel.output.textContent = '';
	const config = panel.config;
	if (!config) return;
	panel.hint.textContent = `${SAMPLE_HINTS[config.type] || 'What the source’s URL returns.'} Kept in this browser tab only.`;
	// a source the instance does not load has no events to preview
	const refused = CORE.source(config, {
		schema: WS.schemaCore(),
		presets: Object.keys(presets.byName).length ? presets.byName : undefined,
	});
	if (refused.length) {
		panel.output.appendChild(refusedBox(refused.map((cause) => messageOf('source', cause, config))));
		return;
	}
	if (!panel.area.value.trim()) {
		panel.output.appendChild(el('p', { class: 'cfg-empty', text: 'No sample yet: paste one above.' }));
		return;
	}
	const instance = WS.get('instance.json') || {};
	const result = SOURCE_TEST.run(config, panel.area.value, {
		tz: instance.timezone || undefined,
		daysAhead: instance.daysAhead,
		presets: presets.byName,
	});
	panel.output.append(...resultNodes(result));
}

function schedule(panel) {
	if (panel.timer) clearTimeout(panel.timer);
	panel.timer = setTimeout(() => render(panel), 300);
}

/* keeps the sample for this tab and runs the test again */
function sampleChanged(panel) {
	try {
		sessionStorage.setItem(SAMPLE_KEY, panel.area.value.length < MAX_SAMPLE_KEPT ? panel.area.value : '');
	} catch {}
	schedule(panel);
}

function loadSampleFile(panel, input) {
	const file = input.files[0];
	if (!file) return;
	file.text().then((text) => {
		panel.area.value = text.replace(/^\uFEFF/, '');
		sampleChanged(panel);
	});
	input.value = '';
}

/* the sample and its file input change nothing in the source: their events
   stay in the panel */
function listen(panel, fileInput) {
	panel.area.addEventListener('input', (event) => {
		event.stopPropagation();
		sampleChanged(panel);
	});
	panel.area.addEventListener('change', (event) => event.stopPropagation());
	fileInput.addEventListener('change', (event) => {
		event.stopPropagation();
		loadSampleFile(panel, fileInput);
	});
}

function panelOf() {
	const area = el('textarea', {
		id: 'cfg-sample',
		rows: '10',
		spellcheck: 'false',
		autocomplete: 'off',
		wrap: 'off',
		'aria-describedby': 'cfg-sample-hint',
	});
	try {
		area.value = sessionStorage.getItem(SAMPLE_KEY) || '';
	} catch {}
	return {
		area: area,
		hint: el('small', { class: 'cfg-hint', id: 'cfg-sample-hint' }),
		output: el('div', { class: 'cfg-test-output', 'aria-live': 'polite' }),
		config: null,
		timer: null,
	};
}

function sourceTestPanel(main) {
	const box = main.querySelector('[data-cfg-sourcetest]');
	if (!box) return null;
	const panel = panelOf();
	const fileInput = el('input', { type: 'file', hidden: '', accept: '.html,.htm,.json,.xml,.rss,.atom,.ics,.txt' });
	listen(panel, fileInput);
	box.classList.add('cfg-test');
	box.append(
		el('label', { for: 'cfg-sample', text: 'Sample' }),
		panel.area,
		panel.hint,
		el('p', { class: 'cfg-actions' }, [
			button('Load a file…', () => fileInput.click()),
			button('Clear', () => {
				panel.area.value = '';
				sampleChanged(panel);
			}),
		]),
		fileInput,
		panel.output,
	);
	return {
		update: (obj) => {
			panel.config = obj;
			schedule(panel);
		},
	};
}

export { sourceTestPanel };
