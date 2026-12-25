/* What is missing or wrong in the hand-written part of a schema and its
   texts (docs/schema.md), as texts; works on the resolved schema. */
import { textKey } from '../../site/assets/texts/t.js';

const keysOf = (type) => type.o || type.c;
const isText = (type) => type === 's';
const listOf = (type, items) => items.includes(type.l);

/* whether a control can edit a value of a type of the generated part */
const FITS = {
	text: isText,
	textarea: isText,
	number: (type) => ['i', 'u', 'f'].includes(type),
	checkbox: (type) => type === 'b',
	select: isText,
	choices: (type) => listOf(type, ['s']),
	lines: (type) => listOf(type, ['s', 'i', 'u']),
	icon: (type) => listOf(type, ['s']),
	colour: isText,
	object: (type) => !!keysOf(type),
	list: (type) => !!type.l && !!keysOf(type.l),
	map: (type) => !!type.m,
	custom: () => true,
};
const SUGGESTIONS = ['categories', 'places', 'dayLists', 'timezones'];

function controlProblems(field, { widgets }) {
	const fits = Object.hasOwn(FITS, field.control) ? FITS[field.control] : null;
	if (!fits) return [`unknown control “${field.control}”`];
	const p = [];
	if (!fits(field.type)) p.push(`the control “${field.control}” does not fit the type ${JSON.stringify(field.type)}`);
	if (['select', 'choices'].includes(field.control) && !field.choices?.length) p.push('no choices');
	if (field.control === 'map' && !field.value) p.push('a map without “value”');
	if (field.control === 'custom' && !widgets.has(field.widget)) p.push(`unknown widget “${field.widget}”`);
	return p;
}

function propertyProblems(field) {
	const p = [];
	if (field.suggest && !SUGGESTIONS.includes(field.suggest)) p.push(`unknown suggestions “${field.suggest}”`);
	if (field.short && !Object.hasOwn(field.type.c || {}, field.short)) p.push(`“short” names no key: “${field.short}”`);
	return p;
}

const conditionProblems = (when, keys) =>
	when
		.filter((c) => !c.in?.length || !keys.some((known) => Object.hasOwn(known, c.key)))
		.map((c) => `a condition without a known key or values: “${c.key}”`);

/* top: a field of the file itself, which names its section; the entries
   below it are in the same one */
function sectionProblems(field, { schema, top }) {
	if (!top && !field.section) return [];
	return schema.sections.some((s) => s.id === field.section) ? [] : [`unknown section “${field.section}”`];
}

function fieldProblems(field, ctx) {
	if (field.input === false) return field.why ? [] : ['no input and no reason (“why”)'];
	if (!field.control) return ['no entry'];
	return [
		...controlProblems(field, ctx),
		...propertyProblems(field),
		...conditionProblems(field.when, [ctx.siblings, ctx.schema.root.fields || {}]),
		...sectionProblems(field, ctx),
		...(textKey(field.textKeys, 'label', ctx.texts) ? [] : ['no label']),
	];
}

function walk(field, ctx) {
	const inner = { ...ctx, top: false };
	const keys = field.fields || field.item || {};
	return [
		...fieldProblems(field, ctx).map((text) => `${field.path}: ${text}`),
		...Object.values(keys).flatMap((f) => walk(f, { ...inner, siblings: keys })),
		...[field.key, field.value].filter(Boolean).flatMap((f) => walk(f, { ...inner, siblings: {} })),
	];
}

/**
 * @param {import('../../site/assets/schema/resolve.js').Schema} schema
 * @param {import('../../site/assets/texts/t.js').Texts} texts
 * @param {Set<string>} widgets The names of the registered widgets.
 * @returns {string[]}
 */
export function completenessProblems(schema, texts, widgets) {
	const { root, sections, ignored } = schema;
	const ctx = { schema, texts, widgets, siblings: root.fields || {}, top: true };
	return [
		...ignored.map((path) => `${path}: the core has no such key`),
		...sections.flatMap((s) => [
			...conditionProblems(s.when, [root.fields || {}]).map((text) => `section ${s.id}: ${text}`),
			...(textKey(s.textKeys, 'title', texts) ? [] : [`section ${s.id}: no title`]),
		]),
		// an object with fixed keys is the page itself: no label, no section
		...(root.fields
			? Object.values(root.fields).flatMap((f) => walk(f, ctx))
			: walk(root, { ...ctx, top: sections.length > 0 })),
	];
}
