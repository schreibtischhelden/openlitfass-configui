/* openLitfass config: the page of the compose generator, the form of
   pages/compose.md and the files made from it (assets/composegen.js). */
import { build, parsePin, variables as VARIABLES } from './composegen.js';
import { downloadBlob } from './downloads.js';
import { DRAFT_PREFIX } from './drafts.js';
import { button, el } from './elements.js';
import { decorate, getValue, setValue } from './formfields.js';
import { resultBar } from './resultbar.js';
import { fileState } from './resulttext.js';

/* the pinned release, kept up to date by Dependabot */
const PIN_FILE = 'assets/openlitfass/Dockerfile';
const DRAFT_KEY = `${DRAFT_PREFIX}compose`;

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

const HINTS = {
	image_version: { hint: 'Empty: the current release, pinned with its digest.' },
	image_digest: { placeholder: 'sha256:…', hint: 'Only needed for another version.' },
	instance_folder: {
		placeholder: './my-calendar',
		hint: 'The folder with instance.json and sources/, mounted as /instance. A relative path starts at the folder of compose.yaml.',
	},
	container_name: { placeholder: 'openlitfass' },
	run_as_user: {
		placeholder: '65532:65532',
		hint: 'The image runs as 65532. It writes to the instance folder, so on Linux enter the owner of that folder (output of “id -u” and “id -g”).',
	},
	memory_limit: { placeholder: '300', hint: 'In MiB; 0 for no limit.', attrs: { inputmode: 'numeric' } },
	time_zone: { placeholder: 'UTC', hint: 'Of the log only; event times follow “timezone” in instance.json.' },
	hardening: {
		hint: 'Drops all capabilities, forbids new privileges and makes the container read-only apart from /instance and /tmp.',
	},
	port: { placeholder: '8080', hint: 'On the host; the container listens on 8080.', attrs: { inputmode: 'numeric' } },
	metrics_port: {
		hint: 'Empty: no metrics and no detailed status. Published on this computer only.',
		attrs: { inputmode: 'numeric' },
	},
	proxy_hostname: { placeholder: 'calendar.example.org' },
	proxy_network: { placeholder: 'traefik', hint: 'The Docker network Traefik is connected to; it must exist.' },
	entry_point: { placeholder: 'websecure' },
	certificate_resolver: { hint: 'The name from Traefik’s configuration, if it issues the certificate.' },
	credential_variables: {
		placeholder: 'OL_AUTH_VERANSTALTER',
		hint: 'The names your sources give in “authEnv”, one per line. Never the credentials themselves.',
	},
	fetch_interval: { placeholder: '6h', hint: 'For example 30m or 6h; 0s only serves what is in data/.' },
	language: { placeholder: 'en', hint: 'openLitfass 0.16 and later.' },
	further_languages: {
		placeholder: 'de',
		hint: 'Interface languages in addition: de, en. openLitfass 0.16 and later.',
	},
	user_agent_contact: { placeholder: 'https://example.org or mailto:…', hint: 'Default: baseUrl of instance.json.' },
	connection_limit: { placeholder: '256', attrs: { inputmode: 'numeric' } },
	connections_per_address: {
		placeholder: '16',
		hint: '0 switches the limit off; needed behind Cloudflare, another CDN or a proxy on another host.',
		attrs: { inputmode: 'numeric' },
	},
	shutdown_delay: { placeholder: '0s', hint: 'Up to 1m; for a load balancer in front.' },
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

const names = () => Object.keys(FIELDS).concat(VARIABLES.map((v) => v.name));

/* the input of build() as the form holds it */
function readInput(main) {
	const values = { variables: {} };
	Object.keys(FIELDS).forEach((name) => {
		values[FIELDS[name]] = getValue(main, name) || '';
	});
	VARIABLES.forEach((v) => {
		values.variables[v.name] = getValue(main, v.name) || '';
	});
	return values;
}

/* ---------- the draft in this browser ---------- */

function keepDraft(main) {
	const draft = {};
	names().forEach((name) => {
		draft[name] = getValue(main, name);
	});
	try {
		localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
	} catch {}
}

function fillFromDraft(main) {
	let draft = null;
	try {
		draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
	} catch {}
	if (draft) Object.keys(draft).forEach((name) => setValue(main, name, draft[name]));
}

function dropDraft() {
	try {
		localStorage.removeItem(DRAFT_KEY);
	} catch {}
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
		preview: OUTPUTS.map((output) => outputOf(page, output)),
		previewLabel: 'Show files',
		actions: [['Copy', () => copy(page, compose)]],
	});
	page.status = page.result.message;
}

function render(main, page) {
	page.current = build(readInput(main), page.pin);
	OUTPUTS.forEach((o) => {
		page.outputs[o.key].textContent = page.current[o.key];
	});
	page.result.update({
		problems: page.current.problems,
		notes: page.current.notes,
		file: OUTPUTS[0].file,
		state: fileState({ instance: false, saved: false }),
	});
}

function startOver(main, page) {
	if (!window.confirm('Clear all fields of this page?')) return;
	dropDraft();
	main.querySelectorAll('form').forEach((form) => form.reset());
	render(main, page);
	page.status.textContent = 'All fields cleared.';
}

/* the line above the form */
function renderBar(main, page) {
	const bar = main.querySelector('[data-cfg-compose-bar]');
	bar.classList.add('cfg-import');
	bar.append(
		button('Start over', () => startOver(main, page)),
		' Your input is kept in this browser until you start over.',
	);
}

/* the pinned release; without it the version has to be entered */
function loadPin(main, page) {
	window
		.fetch(PIN_FILE)
		.then((response) => (response.ok ? response.text() : ''))
		.then((text) => {
			page.pin = parsePin(text);
		})
		.catch(() => {})
		.then(() => render(main, page));
}

/* ---------- the page ---------- */

function setUp(main, box) {
	const page = {
		pin: null,
		current: build({}, null),
		outputs: {},
		/* the bar and its message line, set by attachBar */
		result: null,
		status: null,
	};
	decorate(
		main,
		names().map((name) => Object.assign({ name: name }, HINTS[name])),
	);
	main.addEventListener('mdp:form-submit', (event) => event.preventDefault());

	attachBar(box, page);
	renderBar(main, page);

	const changed = () => {
		keepDraft(main);
		render(main, page);
	};
	main.addEventListener('input', changed);
	main.addEventListener('change', changed);

	fillFromDraft(main);
	render(main, page);
	loadPin(main, page);
}

/* sets up the generator, if the rendered page has its box */
export function setUpComposePage(main) {
	const box = main.querySelector('[data-cfg-compose]');
	if (box) setUp(main, box);
}
