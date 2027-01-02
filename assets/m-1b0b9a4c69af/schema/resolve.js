/* Joins the two parts of the schema of a kind of file: the keys and types
   generated from the core (core/<version>.js) and the hand-written additions
   (fields/<kind>.js), for an older format with its overrides
   (overrides/<version>.js) on top. The result has one description per key,
   with the properties of the additions as they are. The formats are described
   in docs/schema.md. Pure functions, no DOM. */

/**
 * A node of the generated part; the notation is described in
 * tests/corecheck/schema_walk_test.go.
 *
 * @typedef {string | { l?: any, m?: any, o?: Record<string, any>, c?: Record<string, any> }} CoreNode
 */

/**
 * Holds when the key has one of the values of `in` or, with `filled`, any
 * value (true) or none (false). `keep`: a field that this condition hid in
 * the loaded file as well stays as it is there.
 *
 * @typedef {{ key: string, keep?: boolean } & ({ in: (string | number | boolean)[], filled?: undefined } | { filled: boolean, in?: undefined })} Condition
 */

/**
 * What an entry and its description have in common.
 *
 * @typedef {object} Properties
 * @property {'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'choices' | 'lines' | 'icon' | 'colour' | 'hours' | 'object' | 'list' | 'map' | 'members' | 'custom'} [control]
 * @property {string} [section]
 * @property {boolean} [required]
 * @property {boolean} [unique]
 * @property {number} [min]
 * @property {number} [max]
 * @property {boolean} [zeroUnset]
 * @property {number} [maxLength]
 * @property {string} [pattern]
 * @property {'date' | 'time' | 'url' | 'email' | 'tel'} [format]
 * @property {boolean} [raw]
 * @property {boolean} [commas]
 * @property {number | 'any'} [step]
 * @property {string | number | boolean | string[]} [default]
 * @property {(string | number | boolean)[]} [choices]
 * @property {boolean} [anyCase]
 * @property {'categories' | 'places' | 'dayLists' | 'placeTypes' | 'timezones' | 'stepVariables'} [suggest]
 * @property {string} [env]
 * @property {string} [short]
 * @property {false} [input]
 * @property {string} [why]
 * @property {'file'} [keep]
 * @property {boolean} [deprecated]
 * @property {string} [widget]
 * @property {string[]} [keyOrder]
 */

/**
 * An entry of the additions.
 *
 * @typedef {Properties & {
 *   when?: Condition | Condition[],
 *   text?: string,
 *   fields?: Record<string, Entry>,
 *   item?: Item,
 *   key?: Entry,
 *   value?: Entry,
 * }} Entry
 */

/** @typedef {{ id: string, open?: boolean, when?: Condition | Condition[] }} SectionEntry */

/**
 * The entries of each element of a list.
 *
 * @typedef {{ fields: Record<string, Entry>, sections?: SectionEntry[], keyOrder?: string[] }} Item
 */

/**
 * The additions of a kind of file: `fields`, or `root` for a file that is
 * not an object with fixed keys.
 *
 * @typedef {object} Additions
 * @property {string | ((obj: any) => string)} [file]
 * @property {SectionEntry[]} [sections]
 * @property {string[]} [keyOrder]
 * @property {Record<string, Entry>} [fields]
 * @property {Entry} [root]
 */

/**
 * The description of a key. One without `control` and without
 * `input: false` has no entry in the additions.
 *
 * @typedef {Properties & {
 *   path: string,
 *   type: CoreNode,
 *   textKeys: string[],
 *   when: Condition[],
 *   fields?: Record<string, Field>,
 *   item?: Field & { sections: Section[] },
 *   key?: Field,
 *   value?: Field,
 * }} Field
 */

/** @typedef {{ id: string, open: boolean, when: Condition[], textKeys: string[] }} Section */

/**
 * `ignored`: paths in the additions that the generated part does not have.
 * Normal for an older format, a mistake for the current one.
 *
 * @typedef {object} Schema
 * @property {string} kind
 * @property {string | ((obj: any) => string)} [file]
 * @property {Section[]} sections
 * @property {Field} root
 * @property {string[]} ignored
 */

/** @typedef {{ path: string, text: string, shared?: string[] }} Place Where an entry is; shared: the common keys, the nearest place first. */

const has = (obj, key) => Object.hasOwn(obj, key);
const join = (path, name) => (path ? `${path}.${name}` : name);
const conditions = (when) => (when ? [when].flat() : []);

/** @returns {Record<string, CoreNode> | undefined} the keys of an object, whether or not it also has a short form */
const keysOf = (node) => node?.o || node?.c;

const holdsKeys = (node) => !!node && (!!keysOf(node) || holdsKeys(node.l) || holdsKeys(node.m));

const textKeysOf = (place) => [place.text, ...(place.shared || [])];

/** @returns {Place} */
const below = (place, name) => ({
	path: join(place.path, name),
	text: `${place.text}.${name}`,
	shared: place.shared?.map((text) => `${text}.${name}`),
});

/**
 * @param {SectionEntry[]} sections
 * @param {Place} place The file or the element of a list they are in.
 * @returns {Section[]}
 */
const describeSections = (sections, place) =>
	sections.map(({ id, open = false, when }) => ({
		id,
		open,
		when: conditions(when),
		textKeys: textKeysOf(below(below(place, 'section'), id)),
	}));

/**
 * The descriptions of the keys of one object, in the order of the entries;
 * keys without an entry last. `order` is the order in the saved file.
 *
 * @param {Record<string, Entry>} entries
 * @param {Record<string, CoreNode>} nodes
 * @param {string[]} order
 * @param {Place} place
 * @param {Set<string>} ignored
 */
function describeKeys(entries, nodes, order, place, ignored) {
	const known = (name) => {
		if (!has(nodes, name)) ignored.add(join(place.path, name));
		return has(nodes, name);
	};
	const names = [...new Set([...Object.keys(entries).filter(known), ...Object.keys(nodes)])];
	return {
		keys: Object.fromEntries(
			names.map((name) => [name, describe(entries[name], nodes[name], below(place, name), ignored)]),
		),
		keyOrder: [...new Set([...order.filter(known), ...names])],
	};
}

/**
 * The entries below an entry that do not fit the type of its key.
 *
 * @param {Entry} entry
 * @param {CoreNode} node
 * @param {Place} place
 */
function misplaced(entry, node, place) {
	const { l, m } = /** @type {any} */ (node);
	const names = (entries) => Object.keys(entries || {});
	return [
		...(keysOf(node) ? [] : names(entry.fields)),
		...(keysOf(l) ? [] : names(entry.item?.fields).map((name) => `*.${name}`)),
		...(m || !entry.key ? [] : ['key']),
		...(m || !entry.value ? [] : ['*']),
	].map((name) => join(place.path, name));
}

/**
 * @param {Entry | undefined} entry
 * @param {CoreNode} node
 * @param {Place} place
 * @param {Set<string>} ignored
 * @returns {Field}
 */
function describe(entry, node, place, ignored) {
	if (!entry) return { path: place.path, type: node, textKeys: [place.text], when: [] };
	const { text, when, fields, item, key, value, keyOrder = [], ...own } = entry;
	const here = { ...place, shared: [...(place.shared || []), ...(text ? [text] : [])] };
	/** @type {Field} */
	const field = {
		...own,
		path: place.path,
		type: node,
		textKeys: textKeysOf(here),
		when: conditions(when),
	};
	for (const path of misplaced(entry, node, place)) ignored.add(path);
	if (entry.input === false) return field;

	const { l, m } = /** @type {any} */ (node);
	if (keysOf(node)) {
		const inner = describeKeys(fields || {}, keysOf(node), keyOrder, here, ignored);
		Object.assign(field, { fields: inner.keys, keyOrder: inner.keyOrder });
	} else if (keysOf(l)) {
		const { sections, ...rest } = item || { fields: {} };
		const element = below(here, '*');
		field.item = {
			...describe({ control: 'object', ...rest }, l, element, ignored),
			sections: describeSections(sections || [], element),
		};
	} else if (m) {
		if (key) field.key = describe(key, 's', below(here, 'key'), ignored);
		if (value || holdsKeys(m)) field.value = describe(value, m, below(here, '*'), ignored);
	}
	return field;
}

/**
 * An entry with the properties an older format replaces; the entries below it
 * are merged key by key.
 *
 * @param {Entry | undefined} entry
 * @param {Entry} change
 * @returns {Entry}
 */
function override(entry, change) {
	const { fields, item, key, value, ...own } = change;
	/** @type {Entry} */
	const out = { ...entry, ...own };
	if (fields) out.fields = overrideKeys(entry?.fields, fields);
	// an item has `fields` like an entry, its other properties are replaced
	if (item) out.item = /** @type {Item} */ (override(/** @type {Entry} */ (entry?.item), /** @type {Entry} */ (item)));
	if (key) out.key = override(entry?.key, key);
	if (value) out.value = override(entry?.value, value);
	return out;
}

/**
 * @param {Record<string, Entry> | undefined} entries
 * @param {Record<string, Entry>} changes
 * @returns {Record<string, Entry>}
 */
function overrideKeys(entries, changes) {
	const changed = Object.entries(changes).map(([name, change]) => [name, override(entries?.[name], change)]);
	return { ...entries, ...Object.fromEntries(changed) };
}

/* whether an older format has none of the keys of a section */
function isGone({ id }, fields, node) {
	const own = Object.keys(fields || {}).filter((name) => fields[name]?.section === id);
	return own.length > 0 && own.every((name) => !has(keysOf(node) || {}, name));
}

/**
 * The schema of a kind of file.
 *
 * @param {string} kind
 * @param {CoreNode} node The kind's part of CORE_SCHEMA.
 * @param {Additions} additions
 * @param {Record<string, Entry>} [overrides] For an older format: the keys of
 *   the file whose entries differ.
 * @returns {Schema}
 */
export function resolve(kind, node, additions, overrides) {
	const { file, sections, keyOrder, root } = additions;
	const fields = overrides ? overrideKeys(additions.fields, overrides) : additions.fields;
	/** @type {Set<string>} */
	const ignored = new Set();
	/** @type {Entry | undefined} */
	const entry = root ?? (keysOf(node) ? { control: 'object', fields, keyOrder } : undefined);
	return {
		kind,
		file,
		sections: describeSections(
			(sections || []).filter((section) => !isGone(section, fields, node)),
			{ path: '', text: kind },
		),
		root: describe(entry, node, { path: '', text: kind }, ignored),
		ignored: [...ignored],
	};
}
