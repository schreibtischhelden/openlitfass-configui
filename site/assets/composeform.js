/* openLitfass config: the page of the compose generator, the form of
   pages/compose.md and the files made from it (assets/composegen.js). */
import { build, parsePin } from './composegen.js';
import { downloadBlob } from './downloads.js';
import { forgetDraft, keepDraft, readDraft } from './drafts.js';
import { button, el } from './elements.js';
import { createForm } from './form/form.js';
import { fromDraft } from './form/plaindraft.js';
import { resultBar } from './resultbar.js';
import { fileState } from './resulttext.js';
import { pageSchema } from './schema/pagekinds.js';
import { VARIABLES } from './schema/variables.js';
import { t } from './texts/t.js';

/* the pinned release, kept up to date by Dependabot */
const PIN_FILE = 'assets/openlitfass/Dockerfile';
const KIND = 'compose';
const schema = pageSchema(KIND);

/** A problem of the generator in words, for the form. @param {import('./composegen.js').Problem} problem */
const said = ({ path, code, values }) => ({
	path,
	text: t(`problem.${code}`, { label: t(`${KIND}.${path}.label`), ...values }),
});

/* form field → key of build()'s input */
const FIELDS = {
	image_version: 'version',
	image_digest: 'digest',
	instance_folder: 'folder',
	container_name: 'name',
	run_as_user: 'user',
	restart_policy: 'restart',
	memory_limit: 'memory',
	time_zone: 'timezone',
	hardening: 'hardening',
	published_on: 'publishedOn',
	port: 'port',
	metrics_port: 'metricsPort',
	reverse_proxy: 'proxy',
	proxy_hostname: 'proxyHost',
	proxy_network: 'proxyNetwork',
	entry_point: 'proxyEntrypoint',
	certificate_resolver: 'proxyResolver',
	credential_variables: 'credentials',
	credentials_from: 'credentialsFrom',
};

const OUTPUTS = [
	{ key: 'compose', file: 'compose.yaml' },
	{ key: 'env', file: 'env.example', hint: 'Save it as .env next to compose.yaml.' },
	{
		key: 'run',
		file: 'docker run command',
		hint: 'Instead of Compose, for a POSIX shell (Linux, macOS, Git Bash). Run it in the folder that holds the instance folder.',
	},
];

/* a value as build() takes it: the text of its input */
const textOf = (value) => [value ?? ''].flat().join('\n');

/* the input of build() for the values of the form */
function inputOf(values) {
	const texts = Object.entries(FIELDS).map(([name, key]) => [key, textOf(values[name])]);
	return {
		...Object.fromEntries(texts),
		variables: Object.fromEntries(VARIABLES.map(({ name }) => [name, textOf(values[name])])),
	};
}

/* ---------- the results ---------- */

function copy(page, output) {
	navigator.clipboard.writeText(page.current[output.key]).then(
		() => {
			page.status.textContent = `Copied the ${output.file}.`;
		},
		() => {
			page.status.textContent = 'Copying failed; select the text instead.';
		},
	);
}

function download(page, output) {
	downloadBlob(new Blob([page.current[output.key]], { type: 'text/plain;charset=utf-8' }), output.file);
	page.status.textContent = `Downloaded ${output.file}.`;
}

/* the heading, text and buttons of one result, in the panel of the bar */
function outputOf(page, output) {
	const code = el('code');
	page.outputs[output.key] = code;
	const actions = [button(`Copy ${output.file}`, () => copy(page, output))];
	if (output.key === 'env') actions.unshift(button(`Download ${output.file}`, () => download(page, output)));
	return el('div', {}, [
		el('h3', {}, [output.file]),
		...(output.hint ? [el('p', { class: 'cfg-hint', text: output.hint })] : []),
		el('pre', { tabindex: '0', 'aria-label': output.file }, [code]),
		el('p', { class: 'cfg-actions' }, actions),
	]);
}

/* puts the result bar in the place of [data-cfg-compose] */
function attachBar(box, page) {
	const [compose] = OUTPUTS;
	page.result = resultBar(box, {
		download: () => download(page, compose),
		reveal: () => page.form.reveal(),
		preview: OUTPUTS.map((output) => outputOf(page, output)),
		previewLabel: 'Show files',
		actions: [['Copy', () => copy(page, compose)]],
	});
	page.status = page.result.message;
}

function render(page) {
	// all values, as one that is the default may still have to be written
	page.current = build(inputOf(page.form.values()), page.pin);
	OUTPUTS.forEach((o) => {
		page.outputs[o.key].textContent = page.current[o.key];
	});
	page.result.update({
		problems: page.form.problems(),
		notes: page.current.notes,
		file: OUTPUTS[0].file,
		state: fileState({ instance: false, saved: false }),
	});
}

function startOver(page) {
	if (!window.confirm('Clear all fields of this page?')) return;
	forgetDraft(KIND);
	page.form.load({});
	render(page);
	page.status.textContent = 'All fields cleared.';
}

/* the line above the form */
function renderBar(main, page) {
	const bar = main.querySelector('[data-cfg-compose-bar]');
	bar.classList.add('cfg-import');
	bar.append(
		button('Start over', () => startOver(page)),
		' Your input is kept in this browser until you start over.',
	);
}

/* the pinned release; without it the version has to be entered */
function loadPin(page) {
	window
		.fetch(PIN_FILE)
		.then((response) => (response.ok ? response.text() : ''))
		.then((text) => {
			page.pin = parsePin(text);
		})
		.catch(() => {})
		.then(() => {
			page.isReady = true;
			render(page);
		});
}

/* ---------- the page ---------- */

function setUp(main, box) {
	const page = {
		pin: null,
		/* the pin file was read, or cannot be */
		isReady: false,
		current: build({}, null),
		outputs: {},
		form: null,
		/* the bar and its message line, set by attachBar */
		result: null,
		status: null,
	};
	// the generator checks its input itself; what the schema has found counts first
	page.form = createForm(schema, {
		unchecked: (values) => (page.isReady ? build(inputOf(values), page.pin).problems.map(said) : []),
	});
	main.querySelector('[data-cfg-form]').append(page.form.element);

	attachBar(box, page);
	renderBar(main, page);

	const changed = () => {
		keepDraft(KIND, page.form.values());
		render(page);
	};
	page.form.element.addEventListener('input', changed);
	page.form.element.addEventListener('change', changed);

	const draft = readDraft(KIND);
	if (draft) page.form.load(fromDraft(schema, draft), { reveal: true });
	render(page);
	loadPin(page);
}

/* sets up the generator, if the rendered page has its box */
export function setUpComposePage(main) {
	const box = main.querySelector('[data-cfg-compose]');
	if (box) setUp(main, box);
}
