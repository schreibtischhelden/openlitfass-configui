/* What a form finds wrong with a file by the schema alone: required values
   that are missing, values of another type and values outside their limits.
   Fields a condition hides are not checked, keys the schema does not know are
   left to corecheck.js. Pure functions, no DOM. */
import { applies, choiceFor, isBlank } from '../schema/values.js';
import { intoIndex, intoKey, join } from './paths.js';
import { entryName, labelOf, problemText, quoted } from './wording.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('../schema/resolve.js').Section} Section */
/** @typedef {import('../schema/resolve.js').Schema} Schema */
/** @typedef {import('../schema/values.js').Scope} Scope */

/**
 * A problem of the file. `path` is the JSON path of the value, such as
 * `places[2].url`. One that `blocks` keeps an entry of a list from being
 * saved in the form. With `ofName`, it is about the name of an entry of a map.
 * `group`: `path` is the field of an object that needs the change, and the
 * message stands once at the group of that object.
 *
 * @typedef {{ path: string, text: string, blocks?: boolean, ofName?: boolean, group?: boolean }} Problem
 */

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/* a map with a name in it is not blank, whatever stands there */
const isMissing = (field, value) => (field.value && isObject(value) ? !Object.keys(value).length : isBlank(value));
const isInteger = (type) => type === 'i' || type === 'u';

/** @param {Field} field @returns {string[]} */
function numberProblems(field, value) {
	const { min, max } = field;
	if (field.zeroUnset && value === 0) return [];
	if (isInteger(field.type) && !Number.isInteger(value)) return [problemText(field, 'integer')];
	if (min !== undefined && max !== undefined && (value < min || value > max))
		return [problemText(field, 'range', { min, max })];
	if (min !== undefined && value < min) return [problemText(field, 'min', { min })];
	return max !== undefined && value > max ? [problemText(field, 'max', { max })] : [];
}

/** @param {Field} field @returns {string[]} */
function textProblems(field, value) {
	const { maxLength, pattern, control } = field;
	if (maxLength !== undefined && value.length > maxLength) return [problemText(field, 'maxLength', { max: maxLength })];
	if (pattern && !new RegExp(`^(?:${pattern})$`, 'u').test(value)) return [problemText(field, 'pattern')];
	if (control === 'select' && choiceFor(field, value) === undefined) return [problemText(field, 'choice', { value })];
	return [];
}

/* per type of the core, the values it takes and the check that names others */
const SCALARS = {
	s: [(value) => typeof value === 'string', 'text'],
	b: [(value) => typeof value === 'boolean', 'boolean'],
	i: [(value) => typeof value === 'number', 'integer'],
	u: [(value) => typeof value === 'number', 'integer'],
	f: [(value) => typeof value === 'number', 'number'],
};

/** @param {any} type As the generated part of the schema names it. @returns the check that fails, or '' */
function otherType(type, value) {
	if (value === undefined || value === null || type === '*' || !type) return '';
	if (typeof type === 'string') return SCALARS[type]?.[0](value) === false ? SCALARS[type][1] : '';
	if (type.l) return Array.isArray(value) ? '' : 'list';
	if (type.c && typeof value === 'string') return '';
	return isObject(value) ? '' : 'object';
}

/** @param {Field} field @returns {string[]} */
function valueProblems(field, value) {
	const other = otherType(field.type, value);
	if (other) return [problemText(field, other)];
	if (isMissing(field, value)) return field.required ? [problemText(field, 'required')] : [];
	if (field.type === 'u' && value < 0 && field.min === undefined) return [problemText(field, 'min', { min: 0 })];
	if (typeof value === 'number' && typeof field.type === 'string') return numberProblems(field, value);
	if (typeof value === 'string' && field.type === 's') return textProblems(field, value);
	return [];
}

/* two elements with the same value of a field that is unique: the later one */
function duplicates(item, list, path) {
	return Object.entries(item.fields)
		.filter(([, field]) => field.unique)
		.flatMap(([key, field]) => {
			const values = list.map((element) => element?.[key]);
			return values.flatMap((value, i) =>
				!isBlank(value) && values.indexOf(value) < i
					? [{ path: `${path}[${i}].${key}`, text: problemText(field, 'unique', { value }), blocks: true }]
					: [],
			);
		});
}

/** @param {Field} field @param {Scope} file @returns {Problem[]} */
function below(field, value, path, file) {
	if (field.fields) {
		const obj = field.short && typeof value === 'string' ? { [field.short]: value } : value;
		return isObject(obj) ? checkKeys(field.fields, [], obj, { path, file }) : [];
	}
	if (field.item && Array.isArray(value))
		return [
			...value.flatMap((element, i) =>
				isObject(element)
					? checkKeys(field.item.fields, field.item.sections, element, { path: `${path}[${i}]`, file })
					: [],
			),
			...duplicates(field.item, value, path),
		];
	if (field.value && isObject(value))
		return Object.entries(value).flatMap(([name, one]) => checkValue(field.value, one, join(path, name), file));
	return [];
}

/* a value that is written in any case, such as an entry of a map */
function checkValue(field, value, path, file) {
	const own = valueProblems(field, value).map((text) => ({ path, text, blocks: true }));
	return own.length ? own : below(field, value, path, file);
}

/** @param {Field} field @param {Scope} file @returns {Problem[]} */
function check(field, value, path, file) {
	return isMissing(field, value) && !field.required ? [] : checkValue(field, value, path, file);
}

/**
 * The problems of the keys of one object.
 *
 * @param {Record<string, Field>} fields
 * @param {Section[]} sections
 * @param {Record<string, any>} values
 * @param {{ path: string, file: Scope }} at
 * @returns {Problem[]}
 */
export function checkKeys(fields, sections, values, { path, file }) {
	const own = { fields, values };
	return Object.entries(fields).flatMap(([key, field]) => {
		if (!field.control || field.input === false) return [];
		const section = sections.find(({ id }) => id === field.section);
		if (!applies([...field.when, ...(section?.when || [])], own, file)) return [];
		if (field.deprecated && values[key] === undefined) return [];
		return check(field, values[key], join(path, key), file);
	});
}

/**
 * What is wrong with the content of a file by its schema.
 *
 * @param {Schema} schema
 * @param {any} obj As `toFile` returns it.
 * @param {Record<string, any>} [given] See `Scope`.
 * @returns {Problem[]}
 */
export function checkFile({ root, sections }, obj, given) {
	if (root.fields)
		return checkKeys(root.fields, sections, obj, { path: '', file: { fields: root.fields, values: obj, given } });
	return check(root, obj, '', { fields: {}, values: {} });
}

/* one step of a path: the field and value below, and the name to show */
function step(field, value, rest) {
	if (field?.fields) {
		const into = intoKey(rest, Object.keys(field.fields));
		if (!into) return null;
		const next = field.fields[into.name];
		return { field: next, value: value?.[into.name], rest: into.rest, name: next.fields ? labelOf(next) : '' };
	}
	if (field?.item) {
		const into = intoIndex(rest);
		if (!into) return null;
		const element = value?.[into.index];
		return {
			field: field.item,
			value: element,
			rest: into.rest,
			name: quoted(entryName(field.item, element), into.index),
		};
	}
	if (field?.value && isObject(value)) {
		const into = intoKey(rest, Object.keys(value));
		return into && { field: field.value, value: value[into.name], rest: into.rest, name: `“${into.name}”` };
	}
	return null;
}

/**
 * The names of the groups and entries a path leads through, outermost first,
 * so that a problem in a list of all problems does not stand without its
 * context.
 *
 * @param {Schema} schema
 * @param {any} obj The content of the file.
 * @param {string} path
 * @returns {string[]}
 */
export function placeOf({ root }, obj, path) {
	const names = [];
	let at = step(root, obj, path);
	while (at) {
		if (at.name) names.push(at.name);
		at = at.rest ? step(at.field, at.value, at.rest) : null;
	}
	return names;
}
