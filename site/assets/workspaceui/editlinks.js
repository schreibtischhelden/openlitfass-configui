/* openLitfass config: the page that edits a file of the loaded instance. */
import { PAGES_PAGE } from '../drafts.js';
import { fileHref } from '../menu/treemodel.js';
import * as WS from '../workspace.js';

const EDIT_PAGES = {
	'instance.json': 'instance',
	'categories.json': 'categories',
	'places.json': 'places',
	'holidays.json': 'holidays',
	'site/css/theme.css': 'theme',
	'sources/': 'source',
	'inbox/': 'inbox',
};

function editLink(path) {
	if (EDIT_PAGES[path]) return `?page=${EDIT_PAGES[path]}`;
	const page = WS.isHtmlPage(path) ? path.replace(/\.html$/i, '.md') : path;
	if (WS.isPage(page)) return WS.has(page) ? `?page=${PAGES_PAGE}&file=${encodeURIComponent(page)}` : '';
	const folder = Object.keys(EDIT_PAGES).find(
		(key) => key.slice(-1) === '/' && path.indexOf(key) === 0 && path.indexOf('/', key.length) < 0,
	);
	return folder ? fileHref(EDIT_PAGES[folder], path) : '';
}

export { editLink };
