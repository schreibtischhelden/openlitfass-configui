/* The field reference of the docs held to the schema: the keys in the tables
   named in list.js, and for a migrated kind also `required`, the default and
   the OL_ variable where a table has a column for them. Returns the problems
   as texts. A pending entry is a difference that is known and accepted until
   the docs follow; it is a problem once they have. Pure functions. */
import { resolve } from '../../site/assets/schema/resolve.js';
import { tables } from './tables.js';

/**
 * A table of a docs page and what it documents.
 *
 * @typedef {object} Spec
 * @property {string} kind
 * @property {string} page The file in site/pages/, without ".md".
 * @property {string} heading The heading above the table, without backticks.
 * @property {string} [column] The column with the keys, "Field" if not given.
 * @property {RegExp} [pattern] Takes the key out of a cell of that column; group 1.
 *   Without it, every text in backticks is a key.
 * @property {string[]} [at] The objects whose keys the rows name, "" for the
 *   file itself; a name stands for the key of each of them that has it.
 * @property {boolean} [complete] The table names every key of these objects.
 * @property {string} [defaults] The column with the default, or "required".
 * @property {string} [variables] The column with the OL_ variable.
 */

const join = (path, name) => (path ? `${path}.${name}` : name);
const keysOf = (node) => node?.o || node?.c;

/* the keys of every object of a node of the generated part, by its path */
function objects(node, path, found) {
	const keys = keysOf(node);
	if (keys) {
		found.set(path, Object.keys(keys));
		for (const [name, child] of Object.entries(keys)) objects(child, join(path, name), found);
	} else if (node?.l || node?.m) objects(node.l || node.m, join(path, '*'), found);
	return found;
}

/* the entries of the additions by path */
function entries(field, found) {
	found.set(field.path, field);
	const below = [...Object.values(field.fields || {}), field.item];
	for (const child of [...below, field.value].filter(Boolean)) entries(child, found);
	return found;
}

function index({ kind, node, additions }) {
	const found = objects(node, '', new Map());
	const paths = new Set([...found].flatMap(([path, keys]) => keys.map((name) => join(path, name))));
	const fields = additions.migrated ? entries(resolve(kind, node, additions).root, new Map()) : new Map();
	return { objects: found, paths, fields };
}

/* the keys a row names, as paths below an object of the spec */
function namesOf(cell, pattern) {
	if (pattern) return [pattern.exec(cell)?.[1]].filter(Boolean);
	return [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1].replace(/\[\]/g, '.*'));
}

/* the durations the docs write for a number of seconds or minutes */
function durations(path, value) {
	const unit = /Seconds$/.test(path) ? 1 : /Minutes$/.test(path) ? 60 : 0;
	if (!unit || typeof value !== 'number') return [];
	const seconds = value * unit;
	return [`${seconds}s`, ...(seconds % 60 ? [] : [`${seconds / 60}m`])];
}

/* what a cell of the default column says against the entry */
function defaultProblems(cell, field) {
	const p = [];
	if ((cell === 'required') !== !!field.required) {
		p.push(field.required ? 'is required in the schema' : 'is not required in the schema');
	}
	if (field.default === undefined || cell === 'see table') return p;
	const value = [field.default].flat().join(', ');
	const written = [value, ...durations(field.path, field.default)];
	if (!written.some((text) => cell.includes(`\`${text}\``))) p.push(`has the default \`${value}\` in the schema`);
	return p;
}

/* whether the row still gives the outdated default that is pending */
function isPendingDefault(path, cell, spec, ctx) {
	const value = ctx.pending[path];
	if (!spec.defaults || typeof value !== 'string' || !cell(spec.defaults).includes(`\`${value}\``)) return false;
	ctx.stated.add(path);
	return true;
}

/* one key a row names: what the entry says against the row */
function keyProblems(path, cell, spec, ctx) {
	if (isPendingDefault(path, cell, spec, ctx)) return [];
	const field = ctx.found.fields.get(path);
	if (!field) return [];
	const p = spec.defaults ? defaultProblems(cell(spec.defaults), field).map((text) => `\`${path}\` ${text}`) : [];
	const variable = spec.variables && /OL_[A-Z0-9_]+/.exec(cell(spec.variables))?.[0];
	if (!variable) return p;
	ctx.variables.add(path);
	if (variable !== field.env) p.push(`\`${path}\` has ${variable}, the schema has ${field.env || 'no variable'}`);
	return p;
}

/* one row: the keys it names, noted in `ctx`, and what is wrong with them.
   A name stands for the key of every object of the spec that has it. */
function rowProblems(row, spec, ctx) {
	const cell = (title) => row[ctx.columns.indexOf(title)] ?? '';
	return namesOf(cell(ctx.key), spec.pattern).flatMap((name) => {
		const paths = ctx.at.map((object) => join(object, name)).filter((path) => ctx.found.paths.has(path));
		if (!paths.length) return [`names the key \`${name}\`, which the schema does not have`];
		return paths.flatMap((path) => {
			ctx.named.add(path);
			return keyProblems(path, cell, spec, ctx);
		});
	});
}

/* the keys a complete table has to name and does not */
function missing(at, names, { found, excepted, pending }) {
	const named = (path) => [...names].some((name) => name === path || name.startsWith(`${path}.`));
	return at.flatMap((object) =>
		(found.objects.get(object) || [])
			.map((name) => join(object, name))
			.filter((path) => !named(path) && !Object.hasOwn(excepted, path) && pending[path] !== null),
	);
}

function tableProblems(spec, pages, ctx) {
	const key = spec.column || 'Field';
	const { at = [''], defaults, variables } = spec;
	const table = tables(pages[spec.page] || '').find((t) => t.heading === spec.heading && t.columns.includes(key));
	if (!table) return [`no table with the column “${key}” under this heading`];
	const columns = [defaults, variables].filter((title) => title && !table.columns.includes(title));
	if (columns.length) return columns.map((title) => `no column “${title}”`);
	const named = new Set();
	const inner = { ...ctx, key, at, columns: table.columns, named };
	const p = table.rows.flatMap((row) => rowProblems(row, spec, inner));
	for (const path of named) ctx.all.add(path);
	if (spec.complete) p.push(...missing(at, named, ctx).map((path) => `the key \`${path}\` is missing`));
	return p;
}

/* keys with an OL_ variable that no table with a column for it names */
const variableProblems = (kind, { found, variables, pending }, specs) =>
	specs.some((spec) => spec.variables)
		? [...found.fields.values()]
				.filter((field) => field.env && !variables.has(field.path) && !Object.hasOwn(pending, field.path))
				.map((field) => `${kind}: no table gives ${field.env} for \`${field.path}\``)
		: [];

const exceptionProblems = (kind, { found, excepted, all }) =>
	Object.keys(excepted).flatMap((path) => {
		if (!found.paths.has(path)) return [`${kind}: the exception \`${path}\` is no key of the schema`];
		return all.has(path) ? [`${kind}: the exception \`${path}\` is documented, remove it`] : [];
	});

/* pending entries that the docs have caught up with */
const pendingProblems = (kind, { found, pending, all, stated }) =>
	Object.entries(pending).flatMap(([path, value]) => {
		if (!found.paths.has(path)) return [`${kind}: the pending \`${path}\` is no key of the schema`];
		if (value === null) return all.has(path) ? [`${kind}: \`${path}\` is documented now, remove it from PENDING`] : [];
		return stated.has(path)
			? []
			: [`${kind}: the docs no longer give \`${value}\` for \`${path}\`, remove it from PENDING`];
	});

function kindProblems(source, pages, specs, { excepted = {}, pending = {} }) {
	const sets = { all: new Set(), variables: new Set(), stated: new Set() };
	const ctx = { found: index(source), excepted, pending, ...sets };
	return [
		...specs.flatMap((spec) =>
			tableProblems(spec, pages, ctx).map((text) => `${spec.page}.md, “${spec.heading}”: ${text}`),
		),
		...variableProblems(source.kind, ctx, specs),
		...exceptionProblems(source.kind, ctx),
		...pendingProblems(source.kind, ctx),
	];
}

/**
 * @param {Record<string, string>} pages The Markdown of the pages by name.
 * @param {Record<string, { node: any, additions: any }>} kinds The two parts of the schema.
 * @param {Spec[]} specs
 * @param {Record<string, Record<string, string>>} exceptions Per kind, path and reason.
 * @param {Record<string, Record<string, string | null>>} [pending] Per kind and
 *   path: null for a key without a row, a text for an outdated default.
 * @returns {string[]}
 */
export function docsProblems(pages, kinds, specs, exceptions, pending = {}) {
	return Object.entries(kinds).flatMap(([kind, parts]) =>
		kindProblems(
			{ kind, ...parts },
			pages,
			specs.filter((spec) => spec.kind === kind),
			{ excepted: exceptions[kind], pending: pending[kind] },
		),
	);
}
