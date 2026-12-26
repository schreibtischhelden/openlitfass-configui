/* The OL_ variables of the core that the Docker Compose page offers. Name,
   default, limits and choices are those of the entries of instance.json with
   `env` (fields/instance.js); a variable without a key there is written out
   here. tests/compose/ holds the list to that schema and to the core. */
import { instance } from './fields/instance.js';

/**
 * @typedef {object} Variable
 * @property {string} name The field of the form.
 * @property {string} env
 * @property {'bool' | 'int' | 'duration' | 'choice' | 'language' | 'languages' | 'text'} type
 * @property {string} def What applies when neither the variable nor instance.json sets it.
 * @property {string[]} [choices]
 * @property {number} [min] For a duration, in seconds.
 * @property {number} [max]
 * @property {string} [pattern]
 * @property {string} [since] The first release that knows it.
 */

/* field of the form, key of instance.json and the first release that knows
   the variable, where that is newer than the oldest one in use; in the order
   in which they are written */
const OFFERED = [
	['static_pages', 'staticPages'],
	['sitemap', 'sitemap'],
	['embed', 'embed'],
	['language', 'language', '0.16'],
	['further_languages', 'languages', '0.16'],
	['content_language', 'contentLanguage', '0.16'],
	['fetch_interval', 'fetchIntervalMinutes'],
	['user_agent_contact', 'userAgentContact'],
	['http_cache', 'httpCache'],
	['private_addresses', 'allowPrivateAddresses'],
	['connection_limit', 'maxConnections'],
	['connections_per_address', 'maxConnectionsPerClient'],
	['shutdown_delay', 'shutdownDelaySeconds'],
	['client_address_in_log', 'logClientIp'],
	['log_format', 'logFormat'],
	['log_level', 'logLevel'],
];

/** The variables that have no key in instance.json, each with the reason. */
export const ONLY_VARIABLES = {
	OL_UPDATE_CHECK: 'about the server, not the instance: whether it looks for a new release',
	OL_METRICS_ADDR: 'written for the metrics port of the container',
	OL_AUTH_: 'prefix of the credentials of sources, which must not be in a file of the instance',
};

const HOUR = 3600;

/* The unit of a duration of instance.json is in the name of its key, as a
   whole number of minutes or seconds; a variable takes a Go duration. */
function unitOf(key) {
	if (key.endsWith('Minutes')) return 60;
	return key.endsWith('Seconds') ? 1 : 0;
}

/**
 * Seconds as a Go duration in the largest unit that needs no fraction:
 * 21600 is “6h”, 90 is “90s”.
 *
 * @param {number} seconds
 */
export function goDuration(seconds) {
	if (seconds && seconds % HOUR === 0) return `${seconds / HOUR}h`;
	return seconds && seconds % 60 === 0 ? `${seconds / 60}m` : `${seconds}s`;
}

/**
 * What the variable of a key takes, by the entry of the key.
 *
 * @param {string} key
 * @param {any} entry
 * @returns {Pick<Variable, 'type' | 'def' | 'choices' | 'min' | 'max' | 'pattern'>}
 */
function valuesOf(key, entry) {
	const unit = unitOf(key);
	if (unit)
		return {
			type: 'duration',
			def: goDuration(entry.default * unit),
			min: entry.min * unit,
			max: entry.max * unit,
		};
	const def = String(entry.default ?? '');
	if (entry.control === 'checkbox') return { type: 'bool', def };
	if (entry.control === 'number') return { type: 'int', def, min: entry.min, max: entry.max };
	if (entry.control === 'select') return { type: 'choice', def, choices: entry.choices };
	if (entry.control === 'choices') return { type: 'languages', def, choices: entry.choices };
	return entry.pattern ? { type: 'language', def, pattern: entry.pattern } : { type: 'text', def };
}

/** @param {string[]} offered @returns {Variable} */
function fromInstance([name, key, since]) {
	const entry = instance.fields[key];
	return { name, env: entry.env, ...valuesOf(key, entry), ...(since && { since }) };
}

/** @type {Variable[]} */
export const VARIABLES = [
	...OFFERED.map(fromInstance),
	{ name: 'update_check', env: 'OL_UPDATE_CHECK', type: 'bool', def: 'true' },
];
