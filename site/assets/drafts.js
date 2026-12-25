/* openLitfass config: what the pages keep in localStorage: the draft of
   each page and the file of the loaded instance it edits. */

const DRAFT_PREFIX = 'ol-config-draft:';
const BOUND_PREFIX = 'ol-config-bound:';
const PAGES_PAGE = 'pages';

/* the draft of a page that edits a file, null without one */
function draftOf(name) {
	try {
		const draft = JSON.parse(localStorage.getItem(DRAFT_PREFIX + name) || 'null');
		return draft?.obj ? draft.obj : null;
	} catch {
		return null;
	}
}

export { BOUND_PREFIX, DRAFT_PREFIX, draftOf, PAGES_PAGE };
