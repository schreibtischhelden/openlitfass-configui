/* The tables of a Markdown page, as far as the docs check reads them: each
   with the heading above it, its column titles and its rows. Code blocks are
   skipped. Pure functions. */

/** @typedef {{ heading: string, columns: string[], rows: string[][] }} Table */

const plain = (text) => text.replace(/`/g, '').trim();

/* the cells of a table line; `\|` is a bar inside a cell */
const cells = (line) =>
	line
		.trim()
		.replace(/^\||\|$/g, '')
		.split(/(?<!\\)\|/)
		.map((cell) => cell.replace(/\\\|/g, '|').trim());

const isSeparator = (line) => /^\s*\|?(\s*:?-+:?\s*\|)+\s*(:?-+:?)?\s*$/.test(line || '');

/**
 * @param {string} markdown
 * @returns {Table[]}
 */
export function tables(markdown) {
	/** @type {Table[]} */
	const found = [];
	const lines = markdown.replace(/\r/g, '').split('\n');
	let heading = '';
	let fenced = false;
	/** @type {Table | null} */
	let table = null;
	lines.forEach((line, i) => {
		if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
		if (fenced || !line.startsWith('|')) {
			table = null;
			const title = !fenced && /^#{1,6}\s+(.*)$/.exec(line);
			if (title) heading = plain(title[1]);
		} else if (table) {
			if (!isSeparator(line)) table.rows.push(cells(line));
		} else if (isSeparator(lines[i + 1])) {
			table = { heading, columns: cells(line).map(plain), rows: [] };
			found.push(table);
		}
	});
	return found;
}
