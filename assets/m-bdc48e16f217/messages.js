/* openLitfass config: the words of a problem and the place of its field. The
   checks and the rules of the forms say what is wrong as data, a code and its
   values, so that one cause reads the same at the field, in the result bar and
   on the start page. The labels and section titles are those of the schema.
   Pure functions, no DOM. */
import { intoIndex, intoKey } from './form/paths.js';
import { entryName, labelOf, problemText, textOf } from './form/wording.js';
import { PAGE_KINDS, pageSchema } from './schema/pagekinds.js';
import { resolve } from './schema/resolve.js';
import { ADDITIONS, CURRENT_SCHEMA } from './schema/versions.js';
import { t } from './texts/t.js';

/** @typedef {import('./schema/resolve.js').Field} Field */

/**
 * What is wrong. `path` is the JSON path of the value, such as
 * `places[2].url`; `code` names the cause.
 *
 * @typedef {{ path: string, code: string, values?: Record<string, any> }} Cause
 */

/* the causes the form finds by the schema alone (form/checks.js) */
const BY_SCHEMA = new Set([
	'required',
	'unique',
	'range',
	'min',
	'max',
	'integer',
	'number',
	'maxLength',
	'pattern',
	'text',
	'boolean',
	'list',
	'object',
	'choice',
]);

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

const schemas = new Map();
function schemaOf(kind) {
	if (!schemas.has(kind))
		schemas.set(kind, PAGE_KINDS[kind] ? pageSchema(kind) : resolve(kind, CURRENT_SCHEMA[kind], ADDITIONS[kind]));
	return schemas.get(kind);
}

/* the key of a map a path starts with; names of a map may hold dots */
function intoName(rest, value) {
	const found = intoKey(rest, isObject(value) ? Object.keys(value) : []);
	if (found) return found;
	const [name] = rest.split(/[.[]/, 1);
	return { name, rest: rest.slice(name.length).replace(/^\./, '') };
}

/* what an entry of a list is called on the page */
const entryTitle = (item, element, index) =>
	(typeof element?.name === 'string' && element.name) ||
	entryName(item, element) ||
	t('form.entry', { number: index + 1 });

/* one step down a path; `entry` is the name of the list or map entry gone into */
function step({ field, value, rest }) {
	if (field.fields) {
		const found = intoKey(rest, Object.keys(field.fields));
		return found && { field: field.fields[found.name], value: value?.[found.name], rest: found.rest, key: found.name };
	}
	if (field.item) {
		const found = intoIndex(rest);
		if (!found) return null;
		const element = value?.[found.index];
		return { field: field.item, value: element, rest: found.rest, entry: entryTitle(field.item, element, found.index) };
	}
	if (!field.value) return null;
	const found = intoName(rest, value);
	return { field: field.value, value: value?.[found.name], rest: found.rest, entry: found.name };
}

/* whether an object on the way names its fields: not where it is all its
   section holds */
function isNamed(schema, at, next) {
	if (at.field !== schema.root) return true;
	const inSection = Object.values(at.field.fields || {}).filter((field) => field.section === next.field.section);
	return inSection.length > 1;
}

/* the field at a path, as far as the schema knows it: `rest` is what is left
   of the path, `entries` the list and map entries on the way */
function walk(kind, path, obj) {
	const schema = schemaOf(kind);
	let at = { field: schema.root, value: obj, rest: path };
	const entries = [];
	let section = null;
	while (at.rest) {
		const next = step(at);
		if (!next) break;
		if (at.field === schema.root && next.key) section = next.field.section;
		if (next.entry) entries.push(next.entry);
		if (next.rest && next.field.fields && isNamed(schema, at, next)) entries.push(textOf(next.field, 'label'));
		at = next;
	}
	// an entry of a list of plain values has the label of its list
	const isItem = /^\[\d+\]$/.test(at.rest);
	const top = section ?? (schema.root.fields ? null : schema.sections[0]?.id);
	return {
		field: at.rest && !isItem ? null : at.field,
		rest: isItem ? '' : at.rest,
		entries,
		section: schema.sections.find(({ id }) => id === top) || null,
	};
}

const lastKey = (path) =>
	path
		.replace(/\[\d+\]$/, '')
		.split('.')
		.pop();

/**
 * The sentence that says how to fix a problem.
 *
 * @param {string} kind of the file (corecheck.kindOf, or “holidays”)
 * @param {Cause} cause
 * @param {any} [obj] The content of the file.
 */
export function messageOf(kind, { path, code, values = {} }, obj) {
	if (code === 'unknown') return t(values.near ? 'problem.unknown.near' : 'problem.unknown', values);
	const { field } = walk(kind, path, obj);
	const label = field ? labelOf(field) : lastKey(path);
	if (!BY_SCHEMA.has(code)) return t(`problem.${code}`, { label, ...values });
	return field ? problemText(field, code, values) : t(`form.error.${code}`, { label, ...values });
}

/**
 * The section, entries and field a path leads to, so that a problem does not
 * stand without its context.
 *
 * @param {string} kind
 * @param {string} path
 * @param {any} [obj]
 * @returns {string[]}
 */
export function placeAt(kind, path, obj) {
	const { field, rest, entries, section } = walk(kind, path, obj);
	const title = section ? textOf(section, 'title') : '';
	const leaf = field ? (path ? textOf(field, 'label') : '') : rest;
	const names = [title, ...entries, leaf || (field ? lastKey(path) : '')];
	return names.filter((name, i) => name && name !== names[i - 1] && !names[i + 1]?.startsWith(`${name} `));
}

/**
 * Whether the form of the file has an input for a path: an unknown key and a
 * key the form does not offer have none.
 *
 * @param {string} kind
 * @param {string} path
 * @param {any} [obj]
 */
export function hasInput(kind, path, obj) {
	const { field, rest } = walk(kind, path, obj);
	return !!path && !rest && !!field?.control && field.input !== false;
}
