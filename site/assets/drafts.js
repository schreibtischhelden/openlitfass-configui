/* openLitfass config: what the pages keep in localStorage: the draft of
   each page and the file of the loaded instance it edits. A browser that
   blocks the storage keeps nothing. */

const DRAFT_PREFIX = 'ol-config-draft:';
const BOUND_PREFIX = 'ol-config-bound:';
const PAGES_PAGE = 'pages';

function stored(key) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function keep(key, value) {
	try {
		localStorage.setItem(key, value);
	} catch {}
}

function forget(key) {
	try {
		localStorage.removeItem(key);
	} catch {}
}

/* the draft of a page as it was kept, null without one */
function readDraft(page) {
	try {
		return JSON.parse(stored(DRAFT_PREFIX + page) || 'null');
	} catch {
		return null;
	}
}

const keepDraft = (page, draft) => keep(DRAFT_PREFIX + page, JSON.stringify(draft));
const forgetDraft = (page) => forget(DRAFT_PREFIX + page);

/* the path of the file a page edits in the loaded instance: '' when the
   user chose to edit none, null when nothing is kept */
const binding = (page) => stored(BOUND_PREFIX + page);
const keepBinding = (page, path) => keep(BOUND_PREFIX + page, path || '');
const forgetBinding = (page) => forget(BOUND_PREFIX + page);

/* the object in the draft of a page that edits a file, null without one */
function draftOf(name) {
	const draft = readDraft(name);
	return draft?.obj ? draft.obj : null;
}

export {
	binding,
	DRAFT_PREFIX,
	draftOf,
	forgetBinding,
	forgetDraft,
	keepBinding,
	keepDraft,
	PAGES_PAGE,
	readDraft,
};
