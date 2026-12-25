/* openLitfass config: instance.json: what the schema alone cannot say about a
   file. The addresses are here as well: a pattern of the schema cannot take
   “HTTPS://”, and the base URL has two messages. No DOM. */
import * as MIGRATIONS from '../../migrations.js';
import { RE } from '../../patterns.js';
import { instance } from '../../schema/fields/instance.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

const { language: LANGUAGE, languages: LANGUAGES } = instance.fields;
const INTERFACE_LANGUAGES = /** @type {string[]} */ (LANGUAGES.choices);
const DEFAULT_LANGUAGE = String(LANGUAGE.default);
/* a phone cuts off more below the icon; the core takes any length */
const SHORT_NAME_LENGTH = 12;
const CONTACT = /^(https?:\/\/|mailto:)[^\s()]+$/i;

function timeZones() {
	try {
		return Intl.supportedValuesOf('timeZone');
	} catch {
		return [];
	}
}

/* schemaVersion has no input, see page.js */
function formatProblems(obj) {
	const now = MIGRATIONS.status(obj);
	if (now.state === 'invalid') return [`schemaVersion must be a version such as “${MIGRATIONS.LATEST}”.`];
	if (now.state === 'outdated')
		return [
			`This file has the format of openLitfass ${now.version}; version ${MIGRATIONS.LATEST} and later do not start with it. Load the whole instance on the start page to migrate it.`,
		];
	return [];
}

/** @param {Record<string, any>} file */
function baseUrlProblems({ baseUrl, sitemap }) {
	if (!baseUrl) return sitemap ? ['The sitemap needs the base URL.'] : [];
	return [
		...(RE.url.test(baseUrl) ? [] : ['Base URL must start with https:// (or http://).']),
		...(/\/$/.test(baseUrl) ? ['Base URL: leave out the trailing slash.'] : []),
	];
}

/* one of the further languages; `base` is the language of the site */
function furtherLanguageProblems(code, i, all, base) {
	if (!INTERFACE_LANGUAGES.includes(code))
		return [
			`Further languages: there are no interface texts for “${code}”, only for ${INTERFACE_LANGUAGES.join(' and ')}.`,
		];
	return [
		...(all.indexOf(code) === i ? [] : [`“${code}” is listed twice.`]),
		...(code === base
			? [`Leave out “${code}”, it is already the language of the site (empty Language means ${DEFAULT_LANGUAGE}).`]
			: []),
	].map((text) => `Further languages: ${text}`);
}

/**
 * The core takes the languages in any case and with spaces.
 *
 * @param {Record<string, any>} file
 */
function languagesProblems({ language, languages }) {
	const codes = (Array.isArray(languages) ? languages : []).map((code) => String(code).trim().toLowerCase());
	const base = String(language || DEFAULT_LANGUAGE)
		.trim()
		.split('-')[0]
		.toLowerCase();
	return codes.flatMap((code, i) => furtherLanguageProblems(code, i, codes, base));
}

/**
 * @param {Record<string, any>} file
 * @param {Record<string, any>} [_extras]
 * @param {string[]} [zones] The known time zones; default: those of the browser.
 * @returns {Problem[]}
 */
function instanceRules(file, _extras, zones = timeZones()) {
	const { shortName, timezone, issuesUrl, userAgentContact } = file;
	const isKnownZone = !timezone || !zones.length || timezone === 'UTC' || zones.includes(timezone);
	const found = {
		schemaVersion: formatProblems(file),
		shortName:
			String(shortName ?? '').length > SHORT_NAME_LENGTH
				? [`Short name is longer than ${SHORT_NAME_LENGTH} characters and may be cut off below the app icon.`]
				: [],
		baseUrl: baseUrlProblems(file),
		timezone: isKnownZone ? [] : [`Time zone “${timezone}” is not a known IANA time zone.`],
		languages: languagesProblems(file),
		issuesUrl: issuesUrl && !RE.url.test(issuesUrl) ? ['Issues URL must be an absolute URL.'] : [],
		userAgentContact:
			userAgentContact && !CONTACT.test(userAgentContact)
				? ['User-Agent contact must be a URL (https://…) or a mailto: address, without spaces or brackets.']
				: [],
	};
	return Object.entries(found).flatMap(([path, texts]) => texts.map((text) => ({ path, text })));
}

export { instanceRules };
