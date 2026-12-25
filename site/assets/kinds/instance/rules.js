/* openLitfass config: instance.json: what the form reports about a file.
   No DOM. */
import * as MIGRATIONS from '../../migrations.js';
import { RE } from '../../patterns.js';
import {
	DEFAULT_LANGUAGE,
	INTERFACE_LANGUAGES,
	LANGUAGE_TAG,
	LOG_CLIENT_IP,
	LOG_FORMATS,
	LOG_LEVELS,
	SERVE_LIMITS,
} from './fields.js';

/* numbers with a lower bound only: key, bound, message */
const MINIMUMS = [
	['fetchIntervalMinutes', 0, 'Fetch interval must be 0 or more minutes.'],
	['fetchTimeoutMinutes', 1, 'Fetch timeout must be at least 1 minute.'],
	['maxEventsPerSource', 1, 'Max events per source must be a whole number of at least 1.'],
	['maxConnections', 1, 'Max connections must be a whole number of at least 1.'],
	['maxConnectionsPerClient', 0, 'Max connections per client must be a whole number of 0 or more.'],
	['httpCacheMaxMB', 1, 'HTTP cache size limit must be a whole number of at least 1 MiB.'],
];

function timeZones() {
	try {
		return Intl.supportedValuesOf('timeZone');
	} catch {
		return [];
	}
}

/* schemaVersion has no input: a new file gets the current format, a loaded
   one keeps what it says, because only the migration on the start page
   changes the rest of the instance to match. */
function schemaProblems(obj) {
	const now = MIGRATIONS.status(obj);
	if (now.state === 'invalid') return [`schemaVersion must be a version such as “${MIGRATIONS.LATEST}”.`];
	if (now.state === 'outdated')
		return [
			'This file has the format of openLitfass ' +
				now.version +
				'; version ' +
				MIGRATIONS.LATEST +
				' and later do not start with it. Load the whole instance on the start page to migrate it.',
		];
	return [];
}

function siteProblems(obj, zones) {
	const p = [];
	if (!obj.name) p.push('Name is required.');
	if (obj.baseUrl && !RE.url.test(obj.baseUrl)) p.push('Base URL must start with https:// (or http://).');
	if (obj.baseUrl && /\/$/.test(obj.baseUrl)) p.push('Base URL: leave out the trailing slash.');
	if (obj.timezone && zones.length && zones.indexOf(obj.timezone) < 0 && obj.timezone !== 'UTC')
		p.push(`Time zone “${obj.timezone}” is not a known IANA time zone.`);
	return p;
}

/* one of the further languages; `base` is the language of the site */
function furtherLanguageProblems(l, i, all, base) {
	const p = [];
	if (INTERFACE_LANGUAGES.indexOf(l) < 0)
		p.push(
			'Further languages: there are no interface texts for “' +
				l +
				'”, only for ' +
				INTERFACE_LANGUAGES.join(' and ') +
				'.',
		);
	else if (all.indexOf(l) !== i) p.push(`Further languages: “${l}” is listed twice.`);
	if (l === base)
		p.push(
			'Further languages: leave out “' +
				l +
				'”, it is already the language of the site (empty Language means ' +
				DEFAULT_LANGUAGE +
				').',
		);
	return p;
}

function languageProblems(obj) {
	const p = [];
	const language = String(obj.language || DEFAULT_LANGUAGE).trim();
	if (!LANGUAGE_TAG.test(language)) p.push('Language should be a language tag such as en, de or de-AT.');
	if (obj.languages === undefined) return p;
	const base = language.split('-')[0].toLowerCase();
	obj.languages.forEach((l, i) => {
		p.push(...furtherLanguageProblems(l, i, obj.languages, base));
	});
	return p;
}

function appearanceProblems(obj) {
	const p = [];
	if (obj.themeColor && !RE.colour.test(obj.themeColor)) p.push('Theme colour should be a hex colour such as #17383D.');
	if (obj.shortName && obj.shortName.length > 12)
		p.push('Short name is longer than 12 characters and may be cut off below the app icon.');
	if (obj.issuesUrl && !RE.url.test(obj.issuesUrl)) p.push('Issues URL must be an absolute URL.');
	if (obj.sitemap && !obj.baseUrl) p.push('The sitemap needs the base URL.');
	return p;
}

function limitProblems(obj) {
	const p = [];
	MINIMUMS.forEach(([key, min, message]) => {
		if (obj[key] !== undefined && !(obj[key] >= min)) p.push(String(message));
	});
	SERVE_LIMITS.forEach((l) => {
		const v = obj[l.key];
		if (v !== undefined && !(Number.isInteger(v) && v >= l.min && v <= l.max))
			p.push(`${l.label} must be a whole number from ${l.min} to ${l.max}.`);
	});
	return p;
}

function logProblems(obj) {
	const p = [];
	const plain = (value) => String(value).trim().toLowerCase();
	if (obj.logClientIp !== undefined && LOG_CLIENT_IP.indexOf(obj.logClientIp) < 0)
		p.push('Log client addresses must be truncated, full or off.');
	if (obj.logFormat !== undefined && LOG_FORMATS.indexOf(plain(obj.logFormat)) < 0)
		p.push('Log format must be text or json.');
	if (obj.logLevel !== undefined && LOG_LEVELS.indexOf(plain(obj.logLevel)) < 0)
		p.push('Log level must be debug, info, warn or error.');
	return p;
}

function contactProblems(obj) {
	if (obj.userAgentContact && !/^(https?:\/\/|mailto:)[^\s()]+$/i.test(obj.userAgentContact))
		return ['User-Agent contact must be a URL (https://…) or a mailto: address, without spaces or brackets.'];
	return [];
}

/**
 * What is wrong with an instance.json, as sentences for the user.
 *
 * @param {Record<string, any>} obj
 * @param {string[]} [zones] the known time zones; default: those of the browser
 * @returns {string[]}
 */
function instanceProblems(obj, zones = timeZones()) {
	return [
		...schemaProblems(obj),
		...siteProblems(obj, zones),
		...languageProblems(obj),
		...appearanceProblems(obj),
		...limitProblems(obj),
		...logProblems(obj),
		...contactProblems(obj),
	];
}

export { instanceProblems, schemaProblems, timeZones };
