/* openLitfass config: the files of an instance as { path: text }: which
   paths belong to it, where a picked file goes and in which order they are
   listed. Pure functions, no DOM. */
import * as MIGRATIONS from './migrations.js';

const ROOT_FILES = ['instance.json', 'categories.json', 'places.json', 'holidays.json'];
const FOLDERS = ['sources/', 'inbox/'];
const PAGES_DIR = 'site/';
// one path segment as markdown-pages.js accepts it in ?page=<name>
const PAGE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
const PAGE_PATH = /^site\/([^/]+)\.md$/i;
const HTML_PATH = /^site\/([^/]+)\.html$/i;
const CUSTOM_SCRIPT = 'site/custom-script.js';
const THEME = MIGRATIONS.THEME;
// also when only site/css/, or the file itself, was picked
const THEME_PATH = /^(?:(?:site\/)?css\/)?theme\.css$/i;

const pageName = (name) => PAGE_NAME.test(String(name));

/* the text of a page of the instance: site/<name>.md */
function isPage(path) {
	const match = PAGE_PATH.exec(path);
	return !!match && PAGE_NAME.test(match[1]);
}

/* an HTML page in site/, as configui writes it next to site/<name>.md */
function isHtmlPage(path) {
	const match = HTML_PATH.exec(path);
	return !!match && PAGE_NAME.test(match[1]);
}

/* files that are kept as text, not parsed as JSON */
function isText(path) {
	return isPage(path) || isHtmlPage(path) || path === CUSTOM_SCRIPT || path === THEME;
}

/* site/<name>.md -> site/<name>.html */
function htmlPath(page) {
	return `site/${page.slice(PAGES_DIR.length).replace(/\.md$/i, '')}.html`;
}

function parse(text) {
	try {
		const obj = JSON.parse(String(text).replace(/^﻿/, ''));
		return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
	} catch {
		return null;
	}
}

/* the file at path as an object; null if there is none or it is no JSON
   object */
function parsed(files, path) {
	return files[path] !== undefined ? parse(files[path]) : null;
}

/* the paths in the order they are listed: the files of the root, sources,
   inbox, text files, the rest */
function sortedPaths(files) {
	const rank = (p) => {
		const root = ROOT_FILES.indexOf(p);
		if (root >= 0) return `0${root}`;
		return (p.indexOf('sources/') === 0 ? '1' : p.indexOf('inbox/') === 0 ? '2' : isText(p) ? '3' : '4') + p;
	};
	return Object.keys(files).sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
}

/**
 * The files no page of the config UI can remove: HTML without its Markdown,
 * custom-script.js, a file that is no JSON object and, with an older format,
 * theme.css, whose page is then read-only.
 *
 * @param {Record<string, string>} files by path
 * @param {boolean} older whether the instance has an older format
 * @returns {string[]} their paths, in the order they are listed
 */
function pagelessFiles(files, older) {
	return sortedPaths(files).filter((path) => {
		if (ROOT_FILES.includes(path) || FOLDERS.some((folder) => path.startsWith(folder))) return !parse(files[path]);
		if (isPage(path)) return false;
		if (isHtmlPage(path)) return files[path.replace(/\.html$/i, '.md')] === undefined;
		return path !== THEME || older;
	});
}

/* where a file belongs in the instance, or '' if it is not a config file */
function classify(path, text) {
	const rel = path.replace(/\\/g, '/').replace(/^\/+/, '');
	if (ROOT_FILES.indexOf(rel) >= 0) return rel;
	if (/^(sources|inbox)\/[^/]+\.json$/i.test(rel)) return rel.replace(/^(sources|inbox)/i, (m) => m.toLowerCase());
	if (isPage(rel)) return `${PAGES_DIR + rel.slice(PAGES_DIR.length).replace(/\.md$/i, '')}.md`;
	if (isHtmlPage(rel)) return `site/${rel.slice(5).replace(/\.html$/i, '')}.html`;
	if (rel.toLowerCase() === CUSTOM_SCRIPT) return CUSTOM_SCRIPT;
	if (THEME_PATH.test(rel)) return THEME;
	if (rel.indexOf('/') >= 0 || !/\.json$/i.test(rel)) return '';
	const obj = parse(text);
	if (!obj) return '';
	if (typeof obj.type === 'string' && typeof obj.url === 'string') return `sources/${rel}`;
	if (typeof obj.title === 'string' && (obj.date || obj.repeat)) return `inbox/${rel}`;
	return '';
}

/* paths below a common top folder (the instance folder) lose it */
function stripTop(paths) {
	const tops = paths.map((p) => (p.indexOf('/') > 0 ? p.split('/')[0] : ''));
	const top = tops[0];
	if (!top || tops.some((t) => t !== top)) return (p) => p;
	// paths that already have the instance layout keep it
	if (paths.every((p) => /^(sources|inbox)\/[^/]+$/i.test(p) || /^site\/[^/]+$/i.test(p) || THEME_PATH.test(p)))
		return (p) => p;
	return (p) => p.slice(top.length + 1);
}

export {
	CUSTOM_SCRIPT,
	classify,
	FOLDERS,
	htmlPath,
	isHtmlPage,
	isPage,
	isText,
	PAGES_DIR,
	pagelessFiles,
	pageName,
	parse,
	parsed,
	ROOT_FILES,
	sortedPaths,
	stripTop,
	THEME,
	THEME_PATH,
};
