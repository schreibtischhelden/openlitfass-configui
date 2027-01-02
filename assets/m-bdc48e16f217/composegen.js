/* Compose generator: builds a compose.yaml, an env.example and a docker run
   command for the openLitfass image from the form of pages/compose.md.
   Nothing is sent anywhere. Pure functions, tested in tests/compose/unit.js;
   the page is assets/composeform.js. */

import { goDuration, VARIABLES } from './schema/variables.js';
import { t } from './texts/t.js';

const IMAGE = 'ghcr.io/schreibtischhelden/openlitfass';

/**
 * What is wrong with a field of the form: `path` is its name, `code` the cause.
 *
 * @typedef {{ path: string, code: string, values?: Record<string, string | number> }} Problem
 */

/** @param {string} path @param {string} cause @param {Record<string, string | number>} [values] @returns {Problem} */
const problem = (path, cause, values) => ({ path, code: `compose-${cause}`, ...(values && { values }) });

const DURATION_UNITS = { ms: 0.001, s: 1, m: 60, h: 3600 };

/* a Go duration in seconds, NaN if it is none */
function seconds(text) {
	if (text === '0') return 0;
	if (!/^(\d+(\.\d+)?(ms|s|m|h))+$/.test(text)) return NaN;
	return text.match(/[\d.]+(ms|s|m|h)/g).reduce((sum, part) => {
		const unit = /[a-z]+$/.exec(part)[0];
		return sum + parseFloat(part) * DURATION_UNITS[unit];
	}, 0);
}

/* for each type: what is wrong with a value of variable v, null if nothing */
const CHECKS = {
	bool: (v, value) => (['true', 'false'].includes(value) ? null : problem(v.name, 'choice')),
	choice: (v, value) => (v.choices.includes(value) ? null : problem(v.name, 'choice')),
	language: (v, value) => (new RegExp(`^(?:${v.pattern})$`).test(value) ? null : problem(v.name, 'language')),
	languages: (v, value) => {
		const list = value.split(',').map((l) => l.trim().toLowerCase());
		if (list.some((l) => !v.choices.includes(l)))
			return problem(v.name, 'languages', { choices: v.choices.join(', ') });
		return new Set(list).size === list.length ? null : problem(v.name, 'languages-once');
	},
	duration: (v, value) => {
		const s = seconds(value);
		if (Number.isNaN(s)) return problem(v.name, 'duration');
		return s >= v.min && s <= v.max ? null : problem(v.name, 'duration-max', { max: goDuration(v.max) });
	},
	int: (v, value) =>
		/^\d+$/.test(value) && Number(value) >= v.min && Number(value) <= v.max
			? null
			: problem(v.name, 'number', { min: v.min, max: v.max }),
	text: (v, value) => (/[\r\n]/.test(value) ? problem(v.name, 'line') : null),
};

/* the image named by the FROM line of the pin file */
function parsePin(dockerfile) {
	const match = new RegExp(`^FROM\\s+${IMAGE.replace(/[.]/g, '\\.')}:([\\w.-]+)@(sha256:[0-9a-f]{64})\\s*$`, 'm').exec(
		dockerfile || '',
	);
	return match ? { version: match[1], digest: match[2] } : null;
}

/* a double-quoted YAML scalar; "$$" keeps Compose from interpolating */
function yaml(text) {
	return JSON.stringify(String(text)).replace(/\$/g, () => '$$');
}

/* a word for a POSIX shell */
function shell(text) {
	return /^[\w@%+=:,./-]+$/.test(text) ? text : `'${String(text).replace(/'/g, "'\\''")}'`;
}

/* a double-quoted word whose ${PWD} the shell expands */
function shellInFolder(path, rest) {
	return `"\${PWD}/${path.replace(/[\\"$`]/g, '\\$&')}${rest}"`;
}

const isAbsolute = (path) => /^(\/|[A-Za-z]:[\\/])/.test(path);
const relative = (path) => path.replace(/^(\.\/)+/, '').replace(/\/+$/, '') || '.';

/* the check a folder fails, '' for none */
function folderProblem(folder) {
	if (/[\r\n]/.test(folder)) return 'line';
	if (folder.startsWith('~')) return 'folder-home';
	return folder.replace(/^[A-Za-z]:(?=[\\/])/, '').includes(':') ? 'folder-colon' : '';
}

const newerOrSame = (version, since) => {
	const [a, b] = version.split('.').map(Number);
	const [x, y] = since.split('.').map(Number);
	return a > x || (a === x && b >= y);
};

/* The image reference from the form and the pin. */
function imageOf(input, pin, problems, notes) {
	let version = (input.version || '').trim();
	let digest = (input.digest || '').trim();
	if (version && !/^\d+\.\d+(\.\d+)?(-[0-9A-Za-z.]+)?$/.test(version)) {
		problems.push(problem('image_version', 'version'));
		version = '';
	}
	if (digest && !/^sha256:[0-9a-f]{64}$/.test(digest)) {
		problems.push(problem('image_digest', 'digest'));
		digest = '';
	}
	if (!version) {
		if (!pin) {
			problems.push(problem('image_version', 'version-unknown'));
			return { ref: `${IMAGE}:VERSION`, version: '' };
		}
		version = pin.version;
	}
	if (!digest && pin && version === pin.version) digest = pin.digest;
	if (!digest) notes.push(t('compose.note.digest', { version, image: `${IMAGE}:${version}` }));
	return { ref: `${IMAGE}:${version}${digest ? `@${digest}` : ''}`, version: version };
}

/* the values of the OL_ variables the user set, as [env, value] */
function variablesOf(input, version, problems, notes) {
	const set = [];
	const values = input.variables || {};
	VARIABLES.forEach((v) => {
		let value = (values[v.name] || '').trim();
		if (!value || value === 'default') return;
		const wrong = CHECKS[v.type](v, value);
		if (wrong) {
			problems.push(wrong);
			return;
		}
		if (v.type === 'languages')
			value = value
				.split(',')
				.map((l) => l.trim().toLowerCase())
				.join(',');
		if (v.since && version && !newerOrSame(version, v.since))
			notes.push(t('compose.note.since', { env: v.env, since: v.since, version }));
		set.push([v.env, value]);
	});
	return set;
}

/* the credential variables of sources (core: authEnv), one per line */
function credentialsOf(input, problems) {
	const names = [];
	(input.credentials || '')
		.split(/[\s,]+/)
		.filter(Boolean)
		.forEach((name) => {
			if (!/^OL_AUTH_[A-Z0-9_]+$/.test(name) || name.endsWith('_FILE')) {
				problems.push(problem('credential_variables', 'credential', { name }));
			} else if (names.indexOf(name) < 0) names.push(name);
		});
	return names;
}

const secretName = (env) => env.replace(/^OL_AUTH_/, '').toLowerCase();

function portOf(text, fallback, name, problems) {
	const value = (text || '').trim();
	if (!value) return fallback;
	if (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535) return Number(value);
	problems.push(problem(name, 'number', { min: 1, max: 65535 }));
	return fallback;
}

/* the value of a form field, or fallback if it is empty */
const textOf = (input, key, fallback) => (input[key] || '').trim() || fallback;

/* ---------- the container ---------- */

function containerName(input, problems) {
	const name = textOf(input, 'name', 'openlitfass');
	if (/^[a-z0-9][a-z0-9_-]*$/.test(name)) return name;
	problems.push(problem('container_name', 'name'));
	return 'openlitfass';
}

/* the instance folder as a volume takes it: a relative one starts "./" */
function instanceFolder(input, problems) {
	let folder = textOf(input, 'folder', './my-calendar');
	const check = folderProblem(folder);
	if (check) {
		problems.push(problem('instance_folder', check));
		folder = './my-calendar';
	}
	return !isAbsolute(folder) && !/^\.\.?(\/|$)/.test(folder) ? `./${folder}` : folder;
}

function runAsUser(input, problems) {
	const user = textOf(input, 'user', '');
	if (user && !/^\d+(:\d+)?$/.test(user)) {
		problems.push(problem('run_as_user', 'user'));
		return '';
	}
	if (/^0+(:|$)/.test(user)) {
		problems.push(problem('run_as_user', 'user-root'));
		return '';
	}
	return user;
}

function memoryLimit(input, problems) {
	const memory = textOf(input, 'memory', '300');
	if (/^\d+$/.test(memory) && (memory === '0' || Number(memory) >= 32)) return memory;
	problems.push(problem('memory_limit', 'memory'));
	return '300';
}

function logTimezone(input, problems) {
	const zone = textOf(input, 'timezone', 'UTC');
	if (/^[A-Za-z0-9_+\-/]+$/.test(zone)) return zone;
	problems.push(problem('time_zone', 'timezone'));
	return 'UTC';
}

/* the container gets its stop signal; open requests take up to 8 s */
function stopSeconds(variables) {
	const set = variables.find((v) => v[0] === 'OL_SHUTDOWN_DELAY');
	const delay = seconds(set?.[1] || '0');
	return delay > 0 ? Math.ceil(delay) + 10 : 0;
}

/* ---------- the reverse proxy and the ports ---------- */

/* the network and labels of Traefik for the container called name */
function proxySettings(input, name, problems) {
	if (input.proxy !== 'traefik') return { proxy: '', labels: [], network: 'web', externalNetwork: false };
	const host = textOf(input, 'proxyHost', '');
	const router = `traefik.http.routers.${name}.`;
	if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*$/.test(host)) problems.push(problem('proxy_hostname', 'hostname'));
	const plain = (key, fallback, name) => {
		const v = textOf(input, key, fallback);
		if (!v || /^[A-Za-z0-9_.-]+$/.test(v)) return v;
		problems.push(problem(name, 'plain'));
		return fallback;
	};
	const network = plain('proxyNetwork', 'traefik', 'proxy_network');
	const resolver = plain('proxyResolver', '', 'certificate_resolver');
	const labels = [
		'traefik.enable=true',
		`traefik.docker.network=${network}`,
		`${router}rule=Host(\`${/^[A-Za-z0-9.-]+$/.test(host) ? host : 'termine.musterstadt.example'}\`)`,
		`${router}entrypoints=${plain('proxyEntrypoint', 'websecure', 'entry_point')}`,
		`${router}tls=true`,
	];
	if (resolver) labels.push(`${router}tls.certresolver=${resolver}`);
	labels.push(`traefik.http.services.${name}.loadbalancer.server.port=8080`);
	return { proxy: 'traefik', labels: labels, network: network, externalNetwork: true };
}

/* the published ports, and the variables a metrics port needs */
function portSettings(input, proxied, problems) {
	const ports = [];
	const variables = [];
	const port = portOf(input.port, 8080, 'port', problems);
	if (!proxied) ports.push(`${(input.publishedOn === 'all' ? '' : '127.0.0.1:') + port}:8080`);
	if ((input.metricsPort || '').trim()) {
		const metrics = portOf(input.metricsPort, 9090, 'metrics_port', problems);
		if (!proxied && metrics === port) problems.push(problem('metrics_port', 'port-taken'));
		ports.push(`127.0.0.1:${metrics}:9090`);
		variables.push(['OL_METRICS_ADDR', ':9090']);
	}
	return { ports: ports, variables: variables };
}

/* checks the form and turns it into what both outputs are written from */
function plan(input, pin) {
	/** @type {Problem[]} */
	const problems = [];
	const notes = [];
	const image = imageOf(input, pin, problems, notes);
	const out = { problems: problems, notes: notes, image: image.ref };

	out.name = containerName(input, problems);
	out.folder = instanceFolder(input, problems);
	out.user = runAsUser(input, problems);
	out.memory = memoryLimit(input, problems);
	out.restart = textOf(input, 'restart', 'unless-stopped');
	out.hardening = input.hardening !== 'off';
	out.timezone = logTimezone(input, problems);

	out.variables = variablesOf(input, image.version, problems, notes);
	out.stopSeconds = stopSeconds(out.variables);
	Object.assign(out, proxySettings(input, out.name, problems));
	const published = portSettings(input, !!out.proxy, problems);
	out.ports = published.ports;
	out.variables.push(...published.variables);

	out.credentials = credentialsOf(input, problems);
	out.secretFiles = input.credentialsFrom !== 'env';
	return out;
}

function composeFile(p) {
	const lines = [
		'# openLitfass, generated by https://config.openlitfass.org/?page=compose',
		'# Start with: docker compose up -d',
		'services:',
		`  ${p.name}:`,
		`    image: ${p.image}`,
	];
	const list = (key, items) => {
		if (items.length) lines.push(`    ${key}:`, ...items.map((item) => `      - ${item}`));
	};
	if (p.user) lines.push(`    user: ${yaml(p.user)}`);
	lines.push('    environment:', `      TZ: "\${TZ:-${p.timezone}}" # time zone of the log`);
	p.variables.forEach(([env, value]) => lines.push(`      ${env}: ${yaml(value)}`));
	p.credentials.forEach((env) => {
		lines.push(
			p.secretFiles
				? `      ${env}_FILE: /run/secrets/${secretName(env)}`
				: `      ${env}: "\${${env}:?set ${env} in .env}"`,
		);
	});
	list('ports', p.ports.map(yaml));
	list('volumes', [yaml(`${p.folder}:/instance`)]);
	list('networks', [p.network]);
	if (p.secretFiles) list('secrets', p.credentials.map(secretName));
	lines.push('    # The image has its own HEALTHCHECK against /healthz.');
	lines.push(`    restart: ${yaml(p.restart)}`);
	if (p.stopSeconds) lines.push(`    stop_grace_period: ${p.stopSeconds}s # shutdown delay and open requests`);
	if (p.memory !== '0') lines.push(`    mem_limit: ${p.memory}m`);
	if (p.hardening) {
		list('cap_drop', ['ALL']);
		list('security_opt', ['no-new-privileges:true']);
		lines.push('    read_only: true # only /instance and /tmp are written to');
		list('tmpfs', ['/tmp']);
	}
	list('labels', p.labels.map(yaml));
	lines.push('', 'networks:', `  ${p.network}:`);
	if (p.externalNetwork) lines.push('    external: true # the network of the reverse proxy');
	if (p.secretFiles && p.credentials.length) {
		lines.push('', 'secrets:');
		p.credentials.forEach((env) => lines.push(`  ${secretName(env)}:`, `    file: ./secrets/${secretName(env)}.txt`));
	}
	return `${lines.join('\n')}\n`;
}

function envFile(p) {
	const lines = ['# Save as .env next to compose.yaml; do not commit it.', `TZ=${p.timezone}`];
	if (!p.secretFiles && p.credentials.length) {
		lines.push(
			'',
			'# Credentials of sources, as basic:<user>:<password> or bearer:<token>.',
			'# Single quotes keep “$” as it is.',
		);
		p.credentials.forEach((env) => lines.push(`${env}=''`));
	}
	return `${lines.join('\n')}\n`;
}

function runCommand(p) {
	const parts = [['docker run -d'], ['--name', p.name], ['--restart', p.restart]];
	if (p.user) parts.push(['--user', p.user]);
	const env = (name, value) => parts.push(['-e', shell(value === undefined ? name : `${name}=${value}`)]);
	env('TZ', p.timezone);
	p.variables.forEach(([name, value]) => env(name, value));
	p.ports.forEach((port) => parts.push(['-p', port]));
	parts.push([
		'-v',
		isAbsolute(p.folder) ? shell(`${p.folder}:/instance`) : shellInFolder(relative(p.folder), ':/instance'),
	]);
	p.credentials.forEach((name) => {
		if (!p.secretFiles) {
			env(name);
			return;
		}
		parts.push(['-v', shellInFolder(`secrets/${secretName(name)}.txt`, `:/run/secrets/${secretName(name)}:ro`)]);
		env(`${name}_FILE`, `/run/secrets/${secretName(name)}`);
	});
	if (p.proxy) parts.push(['--network', p.network]);
	if (p.stopSeconds) parts.push(['--stop-timeout', String(p.stopSeconds)]);
	if (p.memory !== '0') parts.push(['--memory', `${p.memory}m`]);
	if (p.hardening)
		parts.push(['--cap-drop', 'ALL'], ['--security-opt', 'no-new-privileges'], ['--read-only'], ['--tmpfs', '/tmp']);
	p.labels.forEach((label) => parts.push(['--label', shell(label)]));
	parts.push([p.image]);
	return `${parts.map((part) => part.join(' ')).join(' \\\n  ')}\n`;
}

/* input: the form values; pin: { version, digest } of the current release */
function build(input, pin) {
	const p = plan(input || {}, pin || null);
	return { compose: composeFile(p), env: envFile(p), run: runCommand(p), problems: p.problems, notes: p.notes };
}

export { build, parsePin, VARIABLES as variables };
