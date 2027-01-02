/* The fields of one object: of the file, of a group or of an entry of a
   list, in their sections if they have any. */
import { el } from '../elements.js';
import { applies, isBlank } from '../schema/values.js';
import { custom } from './controls/custom.js';
import { intoKey, join } from './paths.js';
import { createSection } from './sections.js';
import { summaryOf } from './summary.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('../schema/resolve.js').Section} Section */
/** @typedef {import('./form.js').Context} Context */
/** @typedef {import('./form.js').Control} Control */
/** @typedef {import('./form.js').Scope} Scope */
/** @typedef {import('./form.js').Shown} Shown */

/**
 * A field of the object, or the fields that share a widget. The value of a
 * widget is an object with its keys. `extra`: it is no key of the file.
 *
 * @typedef {{ keys: string[], field: Field, control: Control, shared: boolean, extra: boolean, present: boolean }} Child
 */

/**
 * @typedef {object} Layout
 * @property {number} level Of the headings of the sections.
 * @property {string} prefix What their ids start with.
 * @property {string} box The class of the boxes with the fields.
 * @property {Record<string, Field>} [extras] Fields beside those of the file, first in their section.
 */

const hasInput = (field) => !!field.control && field.input !== false;

/** @param {Record<string, Field>} fields @param {Context} ctx @param {Scope} scope @returns {Child[]} */
function childrenOf(fields, ctx, scope, extra = false) {
	/** @type {Child[]} */
	const children = [];
	const widgets = new Set();
	const entries = Object.entries(fields).filter(([, field]) => hasInput(field));
	for (const [key, field] of entries) {
		const base = { field, extra, present: false };
		if (field.control !== 'custom') {
			children.push({ ...base, keys: [key], control: ctx.make(field, scope), shared: false });
		} else if (!widgets.has(field.widget)) {
			widgets.add(field.widget);
			const own = Object.fromEntries(entries.filter(([, other]) => other.widget === field.widget));
			children.push({ ...base, keys: Object.keys(own), control: custom(own, ctx, scope), shared: true });
		}
	}
	return children;
}

/* the elements of the fields; those next to each other share a box */
function boxesOf(children, box) {
	const boxes = [];
	let open = null;
	for (const { control } of children) {
		if (control.wide) {
			open = null;
			boxes.push(control.element);
		} else {
			if (!open) {
				open = el('div', { class: box });
				boxes.push(open);
			}
			open.append(control.element);
		}
	}
	return boxes;
}

const keysAndValue = ({ keys, control, shared }) => (shared ? control.get() || {} : { [keys[0]]: control.get() });

/** @param {Child[]} children */
const valuesOf = (children) =>
	Object.fromEntries(
		Object.entries(Object.assign({}, ...children.map(keysAndValue))).filter(([, value]) => value !== undefined),
	);

/** @param {Child[]} children @param {Record<string, any>} values */
function setValues(children, values) {
	for (const child of children) {
		const { keys, control, shared } = child;
		const own = Object.fromEntries(keys.filter((key) => values[key] !== undefined).map((key) => [key, values[key]]));
		child.present = Object.keys(own).length > 0;
		control.set(shared ? own : own[keys[0]]);
	}
}

/** @param {Child} child whether it holds more than its default */
const isFilled = (child) =>
	Object.values(keysAndValue(child)).some((value) => !isBlank(value) && value !== (child.field.default ?? false));

/* what the summary of a section says of its fields; a widget is described by
   its first key */
const holdsText = (section, children) =>
	summaryOf(
		section,
		children.map((child) => {
			const value = child.shared ? child.control.get()?.[child.keys[0]] : child.control.get();
			return { field: child.field, value, filled: isFilled(child) };
		}),
	);

/* the problems of a child, with the paths from it on; those of a widget
   keep the key */
function problemsOf(child, items) {
	return items.flatMap((item) => {
		const at = intoKey(item.rest, child.keys);
		if (!at) return [];
		return [child.shared ? item : { ...item, rest: at.rest }];
	});
}

/* the fields and sections of the object, and what they show */
class Keys {
	/**
	 * @param {Record<string, Field>} fields
	 * @param {Section[]} sections
	 * @param {Context} ctx
	 * @param {Scope} scope
	 * @param {Layout} layout
	 */
	constructor(fields, sections, ctx, scope, { extras = {}, ...layout }) {
		this.fields = fields;
		this.scope = scope;
		this.children = [...childrenOf(extras, ctx, scope, true), ...childrenOf(fields, ctx, scope)];
		this.sections = sections.map((section) => createSection(section, layout));
		this.element = el('div', { class: sections.length ? 'cfg-sections' : 'cfg-fields' });
		for (const section of this.sections) section.body.append(...boxesOf(this.in(section), layout.box));
		if (sections.length) this.element.append(...this.sections.map((section) => section.element));
		else this.element.append(...this.children.map(({ control }) => control.element));
	}

	in(section) {
		return this.children.filter(({ field }) => field.section === section.id);
	}

	get() {
		return valuesOf(this.children.filter((child) => !child.extra));
	}

	set(values) {
		setValues(
			this.children.filter((child) => !child.extra),
			values || {},
		);
	}

	extras() {
		return valuesOf(this.children.filter((child) => child.extra));
	}

	setExtras(values) {
		setValues(
			this.children.filter((child) => child.extra),
			values,
		);
	}

	/** Shows and hides fields and sections by their conditions. */
	refresh(file) {
		const own = { fields: this.fields, values: this.get() };
		for (const { field, control, present } of this.children) {
			control.element.hidden = !applies(field.when, own, file) || (!!field.deprecated && !present);
			control.refresh?.(file);
		}
		for (const section of this.sections) {
			const children = this.in(section);
			const isEmpty = children.length > 0 && children.every(({ control }) => control.element.hidden);
			const shown = children.filter((child) => !child.control.element.hidden);
			const wasHidden = section.state.hidden;
			section.update({
				hidden: isEmpty || !applies(section.section.when, own, file),
				filled: shown.some(isFilled),
				holds: holdsText(section.section, shown),
			});
			// a section that a condition has just brought is as new
			if (wasHidden && !section.state.hidden) section.element.open = this.startsOpen(section);
			for (const box of section.body.children) {
				const isBox = !children.some(({ control }) => control.element === box) && box.childElementCount > 0;
				if (isBox)
					/** @type {HTMLElement} */ (box).hidden = [...box.children].every((node) => node.hasAttribute('hidden'));
			}
		}
	}

	/** whether it starts open: marked so, with a required field or with a problem */
	startsOpen(section) {
		if (section.section.open || section.state.problems > 0) return true;
		return this.in(section).some(({ field, control }) => field.required && !control.element.hidden);
	}

	/** Opens and closes the sections as a file that is opened anew has them. */
	arrange() {
		for (const section of this.sections) section.element.open = this.startsOpen(section);
	}

	show(saved, drafted) {
		const counts = new Map();
		for (const child of this.children) {
			const own = [problemsOf(child, saved), problemsOf(child, drafted)];
			child.control.show(own[0], own[1]);
			const { section } = child.field;
			counts.set(section, (counts.get(section) || 0) + own[this.scope.draft ? 1 : 0].length);
		}
		for (const section of this.sections) section.update({ problems: counts.get(section.id) || 0 });
	}

	visible() {
		return this.children.filter(
			({ control, field }) =>
				!control.element.hidden && !this.sections.some(({ id, state }) => id === field.section && state.hidden),
		);
	}

	find(rest, open) {
		if (!rest) return this.visible()[0]?.control.find('', open) || null;
		for (const { keys, control, shared } of this.children) {
			const at = intoKey(rest, keys);
			if (at) return control.find(shared ? rest : at.rest, open);
		}
		return null;
	}

	pending() {
		return this.visible().some(({ control }) => control.pending?.());
	}

	broken() {
		return this.visible().flatMap(({ keys, control, shared }) =>
			(control.broken?.() || []).map((item) =>
				shared ? item : { ...item, rest: item.rest ? join(keys[0], item.rest) : keys[0] },
			),
		);
	}
}

/**
 * The fields of an object as one control. It also has `sections`, `children`
 * and the values of the extra fields (`extras`, `setExtras`).
 *
 * @param {Record<string, Field>} fields
 * @param {Section[]} sections
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {Layout} layout
 */
export function createKeys(fields, sections, ctx, scope, layout) {
	const keys = new Keys(fields, sections, ctx, scope, layout);
	return {
		element: keys.element,
		children: keys.children,
		sections: keys.sections,
		get: () => keys.get(),
		set: (values) => keys.set(values),
		extras: () => keys.extras(),
		setExtras: (values) => keys.setExtras(values),
		refresh: (file) => keys.refresh(file),
		show: (saved, drafted) => keys.show(saved, drafted),
		arrange: () => keys.arrange(),
		find: (rest, open) => keys.find(rest, open),
		pending: () => keys.pending(),
		broken: () => keys.broken(),
	};
}
