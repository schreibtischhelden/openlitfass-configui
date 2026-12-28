/* The values of a file as its form holds them, and the file they are saved
   as, by the resolved schema (resolve.js). The rules are described in
   docs/schema.md, "Values". Pure functions, no DOM; arguments are never
   changed. */

import { keyFor, nearest } from './names.js';

/** @typedef {import('./resolve.js').Schema} Schema */
/** @typedef {import('./resolve.js').Field} Field */
/** @typedef {import('./resolve.js').Section} Section */
/** @typedef {import('./resolve.js').Condition} Condition */

/**
 * An element of a list or map. `from` is its index or name in the loaded
 * file and stays with it when it is moved or renamed; a new one has none.
 * `key` is the name in a map.
 *
 * @typedef {{ value: any, from?: number | string, key?: string }} Row
 */

/**
 * The fields of an object and their values. `given`, for the file: what
 * conditions take for keys without a value, before the default.
 *
 * @typedef {{ fields: Record<string, Field>, values: any, given?: Record<string, any> }} Scope
 */

/**
 * What stays the same while the keys of one object are written. `path` is
 * that of the object in the loaded file, `leftOut` collects paths.
 *
 * @typedef {{ file: Scope, path: string, sections: Section[], leftOut: string[] }} Context
 */

const has = (obj, key) => Object.hasOwn(obj, key);
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const join = (path, name) => (path ? `${path}.${name}` : name);
const hasInput = (field) => !!field.control && field.input !== false;

/** @param {Field | undefined} field */
function isMap(field) {
	const type = /** @type {any} */ (field?.type);
	return !!type?.m;
}

const isEmpty = (value) => Object.keys(value).length === 0;

/** Whether a value counts as none; also an object of which no key has one. */
export const isBlank = (value) =>
	value === undefined ||
	value === null ||
	value === '' ||
	Number.isNaN(value) ||
	(Array.isArray(value) ? !value.length : isObject(value) && Object.values(value).every(isBlank));

function isSame(a, b) {
	if (Object.is(a, b) || (isBlank(a) && isBlank(b))) return true;
	if (Array.isArray(a) !== Array.isArray(b) || !isObject(a) !== !isObject(b)) return false;
	if (typeof a !== 'object' || !a || !b) return false;
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => has(b, key) && isSame(a[key], b[key]));
}

/**
 * The keys of an object of the file that the schema knows, by their name in
 * the schema, and the entries it does not know. Of two spellings of a key
 * the last one counts, as in the core.
 *
 * @param {Record<string, any>} keys
 * @param {any} obj
 */
function split(keys, obj) {
	/** @type {Map<string, any>} */
	const known = new Map();
	const others = [];
	for (const [name, value] of Object.entries(isObject(obj) ? obj : {})) {
		const key = keyFor(keys, name);
		if (key === undefined) others.push([name, value]);
		else known.set(key, value);
	}
	return { known, others };
}

/* an object that the file has as a plain text, written out */
const expand = (field, value) => (field.short && typeof value === 'string' ? { [field.short]: value } : value);

/**
 * The choice a value of the file stands for, undefined for none. With
 * `anyCase` the core takes it in any case and with spaces around it.
 *
 * @param {{ choices?: (string | number | boolean)[], anyCase?: boolean }} field
 * @param {any} value
 */
export function choiceFor({ choices = [], anyCase }, value) {
	const plain = anyCase && typeof value === 'string' ? value.trim().toLowerCase() : value;
	return choices.find((choice) => String(choice) === String(plain));
}

/* ---------- file → form ---------- */

/** @param {Field | undefined} field */
function read(field, value) {
	if (field?.fields) {
		const obj = expand(field, value);
		return isObject(obj) ? readKeys(field.fields, obj) : undefined;
	}
	if (field?.item) {
		if (!Array.isArray(value)) return undefined;
		return value.map((element, i) => ({ value: read(field.item, element) ?? {}, from: i }));
	}
	if (isMap(field)) {
		if (!isObject(value)) return undefined;
		return Object.entries(value).map(([key, element]) => ({ key, value: read(field.value, element), from: key }));
	}
	return structuredClone(value);
}

function readKeys(fields, obj) {
	const entries = [];
	for (const [key, value] of split(fields, obj).known) {
		const form = hasInput(fields[key]) ? read(fields[key], value) : undefined;
		if (form !== undefined) entries.push([key, form]);
	}
	return Object.fromEntries(entries);
}

/**
 * The values of the keys that have an input. An object with fixed keys is an
 * object, a list of objects and a map are lists of rows, all else is as in
 * the file. A key the file does not have, or has with a type that does not
 * fit, is missing.
 *
 * @param {Schema} schema
 * @param {any} [obj] The content of the file; none for a new one.
 * @returns {any} An object, or `Row[]` for a file that is a map.
 */
export function toForm({ root }, obj) {
	return read(root, obj) ?? (root.fields ? {} : []);
}

/* ---------- conditions ---------- */

/** @param {Field} field */
const defaultOf = (field) => field.default ?? (field.type === 'b' ? false : undefined);

/**
 * Whether all conditions of a field or section hold. The key of a condition
 * is looked up in the object the field is in, then in the file; one without
 * a value counts with the one given for it or its default.
 *
 * @param {Condition[]} when
 * @param {Scope} own The object the field or section is in.
 * @param {Scope} file
 * @returns {boolean}
 */
export function applies(when, own, file) {
	return when.every(({ key, in: allowed, filled }) => {
		const { fields, values } = has(own.fields, key) ? own : file;
		if (!has(fields, key)) return false;
		const value = values?.[key];
		if (filled !== undefined) return isBlank(value) !== filled;
		if (!isBlank(value)) return allowed.includes(value);
		const given = fields === file.fields ? file.given?.[key] : undefined;
		return allowed.includes(given ?? defaultOf(fields[key]));
	});
}

/* whether a condition hides the field that hid it in the loaded file as well
   and leaves it as it is there */
const isKept = (field, own, before, file) =>
	field.when.some((one) => one.keep && !applies([one], own, file) && !applies([one], before, file));

/** @param {Field} field @param {Scope} own @param {Context} ctx */
function isHidden(field, own, { sections, file }) {
	const section = sections.find(({ id }) => id === field.section);
	return !applies([...field.when, ...(section?.when || [])], own, file);
}

/* ---------- form → file ---------- */

/** @param {Field | undefined} field */
function emptyValue(field) {
	const type = /** @type {any} */ (field?.type);
	if (type === 's') return '';
	if (type === 'b') return false;
	if (type?.l) return [];
	return typeof type === 'object' ? {} : null;
}

/* The write functions return undefined for a value that is left out;
   `must`: it never is. `loaded` is undefined for a value the file lacks. */

/** @param {Field | undefined} field */
function writePlain(field, value, loaded, must) {
	if (loaded !== undefined && isSame(value, loaded)) return loaded;
	if (isBlank(value)) return must ? emptyValue(field) : undefined;
	return must || !isSame(value, defaultOf(field)) ? value : undefined;
}

/** @param {Field} field @param {Context} ctx */
function writeObject(field, value, loaded, must, ctx) {
	const before = expand(field, loaded);
	const obj = writeKeys(field, isObject(value) ? value : {}, before, ctx);
	const names = Object.keys(obj);
	if (!names.length) return must || (isObject(before) && isEmpty(before)) ? obj : undefined;
	const isShort = names.length === 1 && names[0] === field.short && typeof obj[field.short] === 'string';
	return isShort && !(isObject(loaded) && isSame(obj, loaded)) ? obj[field.short] : obj;
}

/** @param {Field} field @param {Context} ctx */
function writeList(field, rows, loaded, must, ctx) {
	const before = Array.isArray(loaded) ? loaded : [];
	const list = (Array.isArray(rows) ? rows : []).map((row) =>
		write(field.item, row.value, before[row.from], true, {
			...ctx,
			path: `${ctx.path}[${row.from}]`,
			sections: field.item.sections,
		}),
	);
	return list.length || must || (Array.isArray(loaded) && !loaded.length) ? list : undefined;
}

/** @param {Field} field @param {Context} ctx */
function writeMap(field, rows, loaded, must, ctx) {
	const before = new Map(isObject(loaded) ? Object.entries(loaded) : []);
	const entries = (Array.isArray(rows) ? rows : [])
		// a row without a name is not finished, unless the file has it like that
		.filter(({ key, from }) => key || (key === '' && from === ''))
		.map(({ key, value, from }) => [
			key,
			write(field.value, value, before.get(from), true, { ...ctx, path: join(ctx.path, from), sections: [] }),
		]);
	return entries.length || must || (isObject(loaded) && isEmpty(loaded)) ? Object.fromEntries(entries) : undefined;
}

/** @param {Field | undefined} field @param {Context} ctx */
function write(field, value, loaded, must, ctx) {
	const writeNested =
		(field?.fields && writeObject) || (field?.item && writeList) || (isMap(field) && writeMap) || null;
	if (!writeNested) return writePlain(field, value, loaded, must);
	// of a type that does not fit: the form could not show it
	if (loaded !== undefined && isBlank(value) && read(field, loaded) === undefined) return loaded;
	return writeNested(field, value, loaded, must, ctx);
}

/**
 * The order of the keys of an object: that of the loaded file, with each new
 * key after the nearest one before it in `keyOrder`, or else before the
 * nearest one after it. Without a loaded key it is `keyOrder`.
 *
 * @param {string[]} keyOrder
 * @param {string[]} loaded The keys of the loaded object that are written.
 * @param {Map<string, any>} written
 */
function orderOf(keyOrder, loaded, written) {
	const names = [...loaded];
	keyOrder.forEach((key, i) => {
		if (!written.has(key) || names.includes(key)) return;
		// the keys before it are in the list by now, if they are written
		const previous = keyOrder.slice(0, i).findLast((name) => names.includes(name));
		const next = keyOrder.slice(i + 1).find((name) => names.includes(name));
		if (previous !== undefined) names.splice(names.indexOf(previous) + 1, 0, key);
		else names.splice(next === undefined ? 0 : names.indexOf(next), 0, key);
	});
	return names;
}

/**
 * The object with the keys of `field.fields` and the unknown ones of the
 * loaded object, see `orderOf`.
 *
 * @param {Field} field
 * @param {Record<string, any>} values
 * @param {any} loaded
 * @param {Context} ctx
 */
function writeKeys({ fields, keyOrder }, values, loaded, ctx) {
	const { known, others } = split(fields, loaded);
	const own = { fields, values };
	const before = { fields, values: Object.fromEntries(known) };
	const entries = keyOrder.map((key) => {
		const field = fields[key];
		const old = known.get(key);
		if (field.keep === 'file') return [key, old];
		if (!hasInput(field)) return [key, values[key] ?? old];
		const path = join(ctx.path, key);
		if (isKept(field, own, before, ctx.file)) return [key, old];
		if (isHidden(field, own, ctx)) {
			if (known.has(key)) ctx.leftOut.push(path);
			return [key, undefined];
		}
		return [key, write(field, values[key], old, !!field.required, { ...ctx, path, sections: [] })];
	});
	const written = new Map([...entries.filter(([, value]) => value !== undefined), ...others]);
	const names = Object.keys(isObject(loaded) ? loaded : {}).map((name) => keyFor(fields, name) ?? name);
	const kept = [...new Set(names)].filter((name) => written.has(name));
	return Object.fromEntries(orderOf(keyOrder, kept, written).map((name) => [name, written.get(name)]));
}

/**
 * The content of the file to save.
 *
 * @param {Schema} schema
 * @param {any} values In the shape of `toForm`.
 * @param {any} [loaded] The content of the loaded file; none for a new one.
 * @param {Record<string, any>} [given] See `Scope`.
 * @returns {{ file: any, leftOut: string[] }} `leftOut`: the paths of the
 *   keys of the loaded file that are not written because their field is
 *   hidden by a condition.
 */
export function toFile({ root, sections }, values, loaded, given) {
	/** @type {string[]} */
	const leftOut = [];
	const file = root.fields ? { fields: root.fields, values, given } : { fields: {}, values: {} };
	return { file: write(root, values, loaded, true, { file, path: '', sections, leftOut }), leftOut };
}

/* ---------- keys the schema does not know ---------- */

/**
 * The keys that a node of the generated part does not know, such as
 * `places[2].adress`, also below keys without an input.
 *
 * @param {any} node
 * @param {any} value The content of the file.
 * @param {string} [path]
 * @returns {{ path: string, near: string }[]} `near`: the known key of the same object that the name resembles, or ''
 */
export function unknown(node, value, path = '') {
	if (node?.l && Array.isArray(value)) return value.flatMap((v, i) => unknown(node.l, v, `${path}[${i}]`));
	if (!isObject(value)) return [];
	if (node?.m) return Object.entries(value).flatMap(([name, v]) => unknown(node.m, v, join(path, name)));
	const keys = node?.o || node?.c;
	if (!keys) return [];
	return Object.entries(value).flatMap(([name, v]) => {
		const key = keyFor(keys, name);
		if (key !== undefined) return unknown(keys[key], v, join(path, name));
		return [{ path: join(path, name), near: nearest(name, Object.keys(keys)) }];
	});
}
