/* The fields of the Docker Compose page (docs/schema.md, "Kinds without a
   file of the core"). They describe the container; the values of the OL_
   variables come from the schema of instance.json by way of variables.js. */
import { VARIABLES } from '../variables.js';

const ONLY_TRAEFIK = { key: 'reverse_proxy', in: ['traefik'] };

const CONTROLS = { bool: 'select', choice: 'select', int: 'number' };

/* The entry of a variable. An empty one leaves the setting to instance.json,
   so a select has no default of its own. The generator checks durations and
   languages, as it does without the form. */
function variable(name, section) {
	const { type, def, choices, min, max } = VARIABLES.find((one) => one.name === name);
	const control = CONTROLS[type] || 'text';
	const values = {
		select: { choices: type === 'bool' ? ['true', 'false'] : choices },
		number: { min, max, default: Number(def) },
		text: def ? { default: def } : {},
	};
	return { section, control, text: 'compose.variable', ...values[control] };
}

/** @type {import('../resolve.js').Entry} */
const PORT = { control: 'number', min: 1, max: 65535 };

/** @type {import('../resolve.js').Additions} */
const additions = {
	sections: [
		{ id: 'image', open: true },
		{ id: 'container', open: true },
		{ id: 'network', open: true },
		{ id: 'site' },
		{ id: 'fetching' },
		{ id: 'server' },
		{ id: 'credentials' },
	],
	fields: {
		image_version: { section: 'image', control: 'text' },
		image_digest: { section: 'image', control: 'text' },

		instance_folder: { section: 'container', control: 'text', default: './my-calendar' },
		container_name: { section: 'container', control: 'text', default: 'openlitfass' },
		run_as_user: { section: 'container', control: 'text' },
		restart_policy: {
			section: 'container',
			control: 'select',
			choices: ['unless-stopped', 'always', 'on-failure', 'no'],
			default: 'unless-stopped',
		},
		memory_limit: { section: 'container', control: 'number', min: 0, default: 300 },
		time_zone: { section: 'container', control: 'text', default: 'UTC' },
		hardening: { section: 'container', control: 'select', choices: ['on', 'off'], default: 'on' },

		published_on: { section: 'network', control: 'select', choices: ['local', 'all'], default: 'local' },
		port: { section: 'network', ...PORT, default: 8080 },
		metrics_port: { section: 'network', ...PORT },
		reverse_proxy: { section: 'network', control: 'select', choices: ['none', 'traefik'], default: 'none' },
		proxy_hostname: { section: 'network', control: 'text', when: ONLY_TRAEFIK },
		proxy_network: { section: 'network', control: 'text', default: 'traefik', when: ONLY_TRAEFIK },
		entry_point: { section: 'network', control: 'text', default: 'websecure', when: ONLY_TRAEFIK },
		certificate_resolver: { section: 'network', control: 'text', when: ONLY_TRAEFIK },

		static_pages: variable('static_pages', 'site'),
		sitemap: variable('sitemap', 'site'),
		embed: variable('embed', 'site'),
		language: variable('language', 'site'),
		further_languages: variable('further_languages', 'site'),
		content_language: variable('content_language', 'site'),

		fetch_interval: variable('fetch_interval', 'fetching'),
		user_agent_contact: variable('user_agent_contact', 'fetching'),
		http_cache: variable('http_cache', 'fetching'),
		private_addresses: variable('private_addresses', 'fetching'),

		connection_limit: variable('connection_limit', 'server'),
		connections_per_address: variable('connections_per_address', 'server'),
		shutdown_delay: variable('shutdown_delay', 'server'),
		client_address_in_log: variable('client_address_in_log', 'server'),
		log_format: variable('log_format', 'server'),
		log_level: variable('log_level', 'server'),
		update_check: variable('update_check', 'server'),

		credential_variables: { section: 'credentials', control: 'lines' },
		credentials_from: { section: 'credentials', control: 'select', choices: ['file', 'env'], default: 'file' },
	},
};

const TYPES = { number: 'i', lines: { l: 's' } };

/* the types, which the core gives for its files, follow from the controls */
const node = {
	o: Object.fromEntries(Object.entries(additions.fields).map(([name, { control }]) => [name, TYPES[control] || 's'])),
};

export const compose = { node, additions };
