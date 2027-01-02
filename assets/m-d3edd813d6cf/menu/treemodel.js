/* openLitfass config: what the menu shows of the loaded instance: the files
   below "Sources" and "Single events", the marks of the other entries and the
   number of problems. No DOM. */

/* a longer list starts closed unless it holds the current page */
const OPEN_UP_TO = 8;

const FOLDER_PAGES = { source: 'sources/', inbox: 'inbox/' };

/* the menu entries that stand for one file, by ?page= */
const FILE_PAGES = {
	instance: 'instance.json',
	categories: 'categories.json',
	places: 'places.json',
	holidays: 'holidays.json',
	theme: 'site/css/theme.css',
};

const isPageFile = (path) => /^site\/[^/]+\.(md|html)$/i.test(path);

/* sources/beispiel-buehne.json -> beispiel-buehne */
const stemOf = (path) => path.slice(path.indexOf('/') + 1).replace(/\.json$/i, '');

/* the address of the form with a file of a folder; without a file the form of
   a new one */
function fileHref(page, path) {
	return path ? `?page=${page}&file=${encodeURIComponent(stemOf(path))}` : `?page=${page}&new`;
}

/**
 * The file of a folder an address names, by its name without ".json" or by
 * its path.
 *
 * @param {string} folder
 * @param {string | null} file the parameter "file"
 * @returns {string | null}
 */
function requestedPath(folder, file) {
	if (!file) return null;
	if (file.startsWith(folder)) return file;
	return `${folder}${file.replace(/\.json$/i, '')}.json`;
}

function countByPath(problems) {
	const counts = {};
	problems.forEach((problem) => {
		counts[problem.path] = (counts[problem.path] || 0) + 1;
	});
	return counts;
}

function group(now, page, counts) {
	const folder = FOLDER_PAGES[page];
	const current = now.page === page;
	const items = now.paths
		.filter((path) => path.startsWith(folder))
		.map((path) => ({
			path: path,
			name: stemOf(path),
			label: now.labels?.[path] || '',
			href: fileHref(page, path),
			problems: counts[path] || 0,
			changed: now.changed.has(path),
			current: current && now.file === path,
		}));
	return {
		count: items.length,
		problems: items.reduce((sum, item) => sum + item.problems, 0),
		open: current || items.length <= OPEN_UP_TO,
		items: items,
		add: { href: fileHref(page, ''), current: current && !items.some((item) => item.current) },
	};
}

/* the state of an entry that stands for files */
function mark(now, paths, counts) {
	return {
		loaded: paths.some((path) => now.paths.includes(path)),
		changed: paths.some((path) => now.changed.has(path)),
		problems: paths.reduce((sum, path) => sum + (counts[path] || 0), 0),
	};
}

/**
 * @param {{ name: string, schema: string, paths: string[], changed: Set<string>,
 *   problems: { path: string }[], page: string, file: string | null,
 *   labels?: Record<string, string> }} now
 *   `page` is the ?page= of the current view, `file` the path of the file it
 *   edits, `labels` the names the sources give themselves
 */
function buildTree(now) {
	const counts = countByPath(now.problems);
	const entries = {};
	Object.keys(FILE_PAGES).forEach((page) => {
		entries[page] = mark(now, [FILE_PAGES[page]], counts);
	});
	const pageFiles = [...new Set([...now.paths, ...Object.keys(counts)])].filter(isPageFile);
	entries.pages = mark(now, pageFiles, counts);
	return {
		head: { name: now.name, files: now.paths.length, schema: now.schema },
		groups: { source: group(now, 'source', counts), inbox: group(now, 'inbox', counts) },
		entries: entries,
		total: now.problems.length,
	};
}

export { buildTree, FOLDER_PAGES, fileHref, OPEN_UP_TO, requestedPath, stemOf };
