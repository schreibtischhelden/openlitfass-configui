/* openLitfass config: instance.json: the values of the form and of the
   file where they differ. No DOM. */

/* the keys whose default the core applies itself are not written */
function withoutDefaults(obj) {
	// the core falls back to baseUrl, so the default is not written
	if (obj.userAgentContact === obj.baseUrl) delete obj.userAgentContact;
	if (obj.logClientIp === 'truncated') delete obj.logClientIp;
	if (obj.logFormat === 'text') delete obj.logFormat;
	if (obj.logLevel === 'info') delete obj.logLevel;
	return obj;
}

/* the further languages of a file; the core takes them in any case and
   with spaces */
function languagesOf(obj) {
	return (Array.isArray(obj.languages) ? obj.languages : []).map((l) => String(l).trim().toLowerCase());
}

/* the value of a select for a choice the core takes in any case and with
   spaces; `fallback` is the core's default */
function choiceOf(value, fallback) {
	return typeof value === 'string' ? value.trim().toLowerCase() : fallback;
}

/* the contact a file sets on its own; '' when it follows the base URL */
function ownContact(obj) {
	const contact = typeof obj.userAgentContact === 'string' ? obj.userAgentContact : '';
	return contact && contact !== obj.baseUrl ? contact : '';
}

export { choiceOf, languagesOf, ownContact, withoutDefaults };
