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
	// text, or on, off and unset
	select: (type) => isText(type) || type === 'b',
	choices: (type) => listOf(type, ['s']),
	lines: (type) => listOf(type, ['s', 'i', 'u']),
	icon: (type) => listOf(type, ['s']),
	colour: isText,
	hours: isText,
	object: (type) => !!keysOf(type),
	list: (type) => !!type.l && !!keysOf(type.l),
	map: (type) => !!type.m,
	members: (type) => !!keysOf(type) && Object.values(keysOf(type)).every(keysOf),
	custom: () => true,
};
const SECTION_TEXTS = ['title', 'intro', 'docs', 'docsPage', 'empty'];
const SUGGESTIONS = ['categories', 'places', 'dayLists', 'placeTypes', 'timezones', 'stepVariables'];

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
		.filter((c) => !(c.filled !== undefined || c.in?.length) || !keys.some((known) => Object.hasOwn(known, c.key)))
		.map((c) => `a condition without a known key or values: “${c.key}”`);

/* sections: those the field has to be in one of; null for the entries below
   it, which are in the same one */
function sectionProblems(field, { sections }) {
	if (!sections && !field.section) return [];
	return sections?.some((s) => s.id === field.section) ? [] : [`unknown section “${field.section}”`];
}

/* the sections of the file (path '') or of the elements of a list */
const describedSections = (sections, path, keys, ctx) =>
	sections.flatMap((s) =>
		[
			...conditionProblems(s.when, [keys, ctx.schema.root.fields || {}]),
			...(textKey(s.textKeys, 'title', ctx.texts) ? [] : ['no title']),
		].map((text) => `${path ? `${path} ` : ''}section ${s.id}: ${text}`),
	);

const sectionsBelow = (field) => [
	...(field.item?.sections || []),
	...[...Object.values(field.fields || {}), field.item, field.key, field.value].filter(Boolean).flatMap(sectionsBelow),
];

/* texts of sections that do not exist, or that no page shows */
function strayTexts({ kind, sections, root }, texts) {
	const known = new Set(
		[...sections, ...sectionsBelow(root)].flatMap((s) =>
			s.textKeys.flatMap((key) => SECTION_TEXTS.map((part) => `${key}.${part}`)),
		),
	);
	return Object.keys(texts)
		.filter((key) => key.startsWith(`${kind}.`) && key.includes('.section.') && !known.has(key))
		.map((key) => `text without a section: ${key}`);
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

const walkKeys = (keys, ctx) => Object.values(keys).flatMap((field) => walk(field, { ...ctx, siblings: keys }));

/* an element of a list: no input of its own, but sections and keys */
function walkItem(item, ctx) {
	const sections = item.sections.length ? item.sections : null;
	return [
		...describedSections(item.sections, item.path, item.fields, ctx),
		...walkKeys(item.fields, { ...ctx, sections }),
	];
}

function walk(field, ctx) {
	const inner = { ...ctx, sections: null, siblings: {} };
	return [
		...fieldProblems(field, ctx).map((text) => `${field.path}: ${text}`),
		...walkKeys(field.fields || {}, inner),
		...(field.item ? walkItem(field.item, inner) : []),
		...[field.key, field.value].filter(Boolean).flatMap((f) => walk(f, inner)),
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
	const ctx = { schema, texts, widgets, siblings: {}, sections };
	return [
		...ignored.map((path) => `${path}: the core has no such key`),
		...describedSections(sections, '', root.fields || {}, ctx),
		...strayTexts(schema, texts),
		// an object with fixed keys is the page itself: no label, no section
		...(root.fields ? walkKeys(root.fields, ctx) : walk(root, { ...ctx, sections: sections.length ? sections : null })),
	];
}
