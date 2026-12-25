/* openLitfass config: imprint and privacy policy (#20): what the Legal
   page asks and says about the files and links it replaces in a
   loaded instance. No DOM. */
const LEGAL_URLS = { impressum: 'impressum.html', datenschutz: 'datenschutz.html' };
const LINKS = { imprintUrl: LEGAL_URLS.impressum, privacyUrl: LEGAL_URLS.datenschutz };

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

export { existingNote, LEGAL_URLS, LINKS, linksQuestion, otherLinks };
