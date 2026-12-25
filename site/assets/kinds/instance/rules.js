/* openLitfass config: instance.json: what the schema alone cannot say about a
   file. The addresses are here as well: a pattern of the schema cannot take
   “HTTPS://”, and the base URL has two messages. No DOM. */
import * as MIGRATIONS from '../../migrations.js';
import { RE } from '../../patterns.js';
import { instance } from '../../schema/fields/instance.js';
import { CURRENT } from '../../schema/versions.js';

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

/* a value that is no text is reported by the form already */
const isOtherType = (key, value) =>
	!['schemaVersion', 'languages'].includes(key) && !!value && typeof value !== 'string';

/* schemaVersion has no input, see page.js. An instance in an older format that
   the user keeps so is checked with the schema of that format: no problem.
   An older file next to the current schema is one. */
function formatProblems(obj, schema) {
	const now = MIGRATIONS.status(obj);
	if (now.state === 'invalid')
		return [`Enter “schemaVersion” in the file as a version such as “${MIGRATIONS.LATEST}”.`];
	if (now.state === 'outdated' && MIGRATIONS.schemaId(now.version) !== schema)
		return [
			`Load the whole instance on the start page to migrate it: openLitfass ${MIGRATIONS.LATEST} and later log an error on every run with a file in the format of ${now.version}.`,
		];
	return [];
}

/** @param {Record<string, any>} file */
function baseUrlProblems({ baseUrl, sitemap }) {
	if (!baseUrl) return sitemap ? ['Enter the “Base URL”, or clear “Sitemap”, which needs it.'] : [];
	return [
		...(RE.url.test(baseUrl) ? [] : ['Enter the “Base URL” with https:// (or http://) at the start.']),
		...(/\/$/.test(baseUrl) ? ['Leave out the slash at the end of the “Base URL”.'] : []),
	];
}

/* one of the further languages; `base` is the language of the site */
function furtherLanguageProblems(code, i, all, base) {
	if (!INTERFACE_LANGUAGES.includes(code))
		return [
			`Clear “${code}” in “Further languages”: there are interface texts only for ${INTERFACE_LANGUAGES.join(' and ')}.`,
		];
	return [
		...(all.indexOf(code) === i ? [] : [`Enter “${code}” only once in “Further languages”.`]),
		...(code === base
			? [
					`Clear “${code}” in “Further languages”: it is already the “Language” of the site (empty means ${DEFAULT_LANGUAGE}).`,
				]
			: []),
	];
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
 * @param {{ schema?: string, zones?: string[] }} [known] The id of the schema in use; default: the current one. The
 *   known time zones; default: those of the browser.
 * @returns {Problem[]}
 */
function instanceRules(file, _extras, { schema = CURRENT, zones = timeZones() } = {}) {
	const { shortName, timezone, issuesUrl, userAgentContact } = file;
	const isKnownZone = !timezone || !zones.length || timezone === 'UTC' || zones.includes(timezone);
	const found = {
		schemaVersion: formatProblems(file, schema),
		shortName:
			String(shortName ?? '').length > SHORT_NAME_LENGTH
				? [`Shorten “Short name” to ${SHORT_NAME_LENGTH} characters: a longer one may be cut off below the app icon.`]
				: [],
		baseUrl: baseUrlProblems(file),
		timezone: isKnownZone ? [] : [`Choose a “Time zone” from the list: “${timezone}” is none of them.`],
		languages: languagesProblems(file),
		issuesUrl:
			issuesUrl && !RE.url.test(issuesUrl) ? ['Enter the “Issues URL” with https:// (or http://) at the start.'] : [],
		userAgentContact:
			userAgentContact && !CONTACT.test(userAgentContact)
				? ['Enter the “User-Agent contact” as a URL (https://…) or mailto: address, without spaces or brackets.']
				: [],
	};
	return Object.entries(found)
		.filter(([path]) => !isOtherType(path, file[path]))
		.flatMap(([path, texts]) => texts.map((text) => ({ path, text })));
}

export { instanceRules };
