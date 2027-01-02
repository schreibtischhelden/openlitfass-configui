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

/* the address of the field, which the page focuses once the file is open */
const atField = (href, field) => (href && field ? `${href}&field=${encodeURIComponent(field)}` : href);

function fileLink(path) {
	if (EDIT_PAGES[path]) return `?page=${EDIT_PAGES[path]}`;
	const page = WS.isHtmlPage(path) ? path.replace(/\.html$/i, '.md') : path;
	if (WS.isPage(page)) return WS.has(page) ? `?page=${PAGES_PAGE}&file=${encodeURIComponent(page)}` : '';
	const folder = Object.keys(EDIT_PAGES).find(
		(key) => key.slice(-1) === '/' && path.indexOf(key) === 0 && path.indexOf('/', key.length) < 0,
	);
	return folder ? fileHref(EDIT_PAGES[folder], path) : '';
}

/**
 * @param {string} path of a file of the instance
 * @param {string} [field] the JSON path of the field to focus there
 */
const editLink = (path, field) => atField(fileLink(path), field);

export { editLink };
