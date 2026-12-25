/* openLitfass config: field descriptors, which map the fields of a form to
   the keys of a JSON file, and the value of a field in the form and in the
   file. No DOM, except that an icon pasted as <svg> is read with DOMParser
   (assets/iconpaths.js). */
import { parseIcon } from './iconpaths.js';
import { getPath, isEmpty, setPath } from './objects.js';
import { joinLines, splitLines, splitList } from './strings.js';

/** @typedef {{ name: string, [option: string]: any }} Field one field of a form */

/* A field descriptor maps one form field to a JSON key:
     { name, key, type, hint, placeholder, attrs, datalist }
   type: text (default), raw (not trimmed), int, number,
   list (comma-separated), lines (one per line), icon,
   bool (single checkbox), boolon (single checkbox for a key that defaults
   to true: written only as false), choices (checkbox group -> array),
   flags (checkbox group -> one Boolean per option), meta (not in JSON). */

/* per type: the JSON value of what the form holds, a text or, for
   checkboxes, the values of the ticked ones */
const FROM_FORM = {
	int: (raw) => (raw === '' ? undefined : parseInt(raw, 10)),
	number: (raw) => (raw === '' ? undefined : Number(raw)),
	list: (raw) => splitList(raw),
	lines: (raw) => splitLines(raw),
	intlist: (raw) =>
		splitList(raw)
			.map((n) => parseInt(n, 10))
			.filter((n) => !Number.isNaN(n)),
	icon: (raw) => parseIcon(raw).paths,
	bool: (raw) => (raw.length ? true : undefined),
	boolon: (raw) => (raw.length ? undefined : false),
	choices: (raw) => raw.slice(),
};

/* per type: what the form shows for a JSON value; `boxes` gives the values
   of all checkboxes of the field */
const TO_FORM = {
	list: (value) => (Array.isArray(value) ? value.join(', ') : value),
	intlist: (value) => (Array.isArray(value) ? value.join(', ') : value),
	lines: (value) => (Array.isArray(value) ? joinLines(value) : value),
	icon: (value) => (Array.isArray(value) ? value.join('\n') : value),
	bool: (value, boxes) => (value === true ? boxes() : []),
	boolon: (value, boxes) => (value === false ? [] : boxes()),
	choices: (value) => (Array.isArray(value) ? value : []),
};

/**
 * Writes what the form holds for one field into the object of the file.
 * An empty value is left out.
 *
 * @param {Record<string, any>} obj
 * @param {Field} d
 * @param {string | string[]} raw the text of the input, or the values of the ticked checkboxes
 */
function putValue(obj, d, raw) {
	if (d.type === 'flags') {
		Object.keys(d.flags).forEach((label) => {
			if (raw.indexOf(label) >= 0) setPath(obj, d.flags[label], true);
		});
		return;
	}
	let value = Object.hasOwn(FROM_FORM, d.type) ? FROM_FORM[d.type](raw) : raw;
	if (typeof value === 'number' && Number.isNaN(value)) value = undefined;
	if (!isEmpty(value)) setPath(obj, d.key || d.name, value);
}

/**
 * What the form shows for one field of the object of a file.
 *
 * @param {Field} d
 * @param {Record<string, any>} obj
 * @param {() => string[]} boxes the values of all checkboxes of the field
 * @returns {any} a text, or the values of the checkboxes to tick
 */
function formValue(d, obj, boxes) {
	if (d.type === 'flags') return Object.keys(d.flags).filter((label) => getPath(obj, d.flags[label]) === true);
	const value = getPath(obj, d.key || d.name);
	return Object.hasOwn(TO_FORM, d.type) ? TO_FORM[d.type](value, boxes) : value;
}

/* the top-level JSON keys the descriptors write */
function topKeys(descs) {
	const keys = [];
	descs.forEach((d) => {
		if (d.type === 'meta') return;
		if (d.type === 'flags') Object.keys(d.flags).forEach((label) => keys.push(d.flags[label].split('.')[0]));
		else keys.push((d.key || d.name).split('.')[0]);
	});
	return keys;
}

export { formValue, putValue, topKeys };
