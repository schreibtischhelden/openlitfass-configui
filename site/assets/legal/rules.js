/* openLitfass config: imprint and privacy policy (#20): what the Legal
   page reports about its fields, and the files and links it replaces in a
   loaded instance. No DOM. */
import { LEGAL_URLS } from './fields.js';

const LINKS = { imprintUrl: LEGAL_URLS.impressum, privacyUrl: LEGAL_URLS.datenschutz };

/**
 * @param {{ name: string, address: string, email: string, hosting: string, hostingCompany: string }} v
 *   the values of the form
 * @returns {string[]}
 */
function legalProblems(v) {
	const problems = [];
	if (!v.name) problems.push('Name: who runs the site is required.');
	if (!v.address) problems.push('Address: a postal address is required.');
	if (!v.email) problems.push('E-mail: an address for fast contact is required.');
	else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
		problems.push(`E-mail: “${v.email}” does not look like an e-mail address.`);
	if (v.hosting === 'github' && v.hostingCompany)
		problems.push('Hosting company is only used for a server of your own; it is left out for GitHub Pages.');
	return problems;
}

/* the links of instance.json that point elsewhere than to the two pages */
function otherLinks(inst) {
	return Object.keys(LINKS).filter((key) => inst[key] && inst[key] !== LINKS[key]);
}

/* asks whether those links may point to the new pages */
function linksQuestion(inst, other) {
	return `instance.json links ${other.map((key) => `${key} to “${inst[key]}”`).join(' and ')}. Point ${
		other.length === 1 ? 'it' : 'them'
	} to the new pages?`;
}

/* the pages the instance already has, for the bar */
function existingNote(existing) {
	if (!existing.length) return '. ';
	return ` already has ${existing.join(' and ')}; adding replaces ${existing.length === 1 ? 'it' : 'them'}. `;
}

export { existingNote, LINKS, legalProblems, linksQuestion, otherLinks };
