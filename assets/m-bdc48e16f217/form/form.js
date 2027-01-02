/* The form of a file, built from its resolved schema (docs/schema.md, "The
   form of a page"). It holds the values, shows and hides fields by their
   conditions and shows each problem at its field. It knows nothing of files,
   drafts or the loaded instance: that is form/page.js. */
import { button, el } from '../elements.js';
import { datalist } from '../formfields.js';
import { toFile, toForm } from '../schema/values.js';
import { t } from '../texts/t.js';
import { checkFile, checkKeys, placeOf } from './checks.js';
import { CONTROLS } from './controls.js';
import { createKeys } from './keys.js';
import { createSection, openAround } from './sections.js';
import { summaryOf } from './summary.js';

/** @typedef {import('../schema/resolve.js').Field} Field */
/** @typedef {import('../schema/resolve.js').Entry} Entry */
/** @typedef {import('../schema/resolve.js').Schema} Schema */
/** @typedef {import('../schema/resolve.js').Section} Section */
/** @typedef {import('../schema/values.js').Row} Row */
/** @typedef {import('./checks.js').Problem} Problem */

/**
 * A problem on its way to its field: `rest` is the path from the control on,
 * '' for the control itself.
 *
 * @typedef {{ rest: string, text: string, blocks?: boolean, ofName?: boolean, group?: boolean }} Shown
 */

/**
 * The object a field is in. `revealed`: its fields show their problems,
 * also those the user has not left yet. `draft`: it is an entry that is
 * being edited and not saved to its list yet.
 *
 * @typedef {{ draft: boolean, revealed: boolean, values: () => Record<string, any> }} Scope
 */

/**
 * A field in the page. Its value has the shape of `toForm`; `get` returns
 * the value of `set` as it is until the user changes it.
 *
 * @typedef {object} Control
 * @property {HTMLElement} element
 * @property {() => any} get
 * @property {(value: any) => void} set
 * @property {(saved: Shown[], drafted: Shown[]) => void} show The problems of the file, and those with the entries
 *   that are being edited in their place.
 * @property {(rest: string, open?: boolean) => HTMLElement | null} find The input for a path; `open` opens the
 *   entry it is in.
 * @property {(file: import('../schema/values.js').Scope) => void} [refresh]
 * @property {() => boolean} [pending] Whether an entry is not saved to its list yet.
 * @property {() => Shown[]} [broken] Inputs that stand for no value, such as “12a” in a number.
 * @property {() => void} [render] Of a list: writes its rows again after its rows were changed from outside.
 * @property {boolean} [wide] Whether it brings its own box.
 */

/** @typedef {(field: Field, ctx: Context, scope: Scope) => Control} Factory */

/**
 * What a page registers for a `custom` control. The value is an object with
 * the keys of the widget.
 *
 * @typedef {object} Widget
 * @property {HTMLElement} element
 * @property {() => Record<string, any>} get
 * @property {(values: Record<string, any>) => void} set
 * @property {(items: Shown[]) => void} [show] Marks the inputs of the problems whose texts are shown below the widget.
 * @property {(rest: string, open?: boolean) => HTMLElement | null} [find]
 * @property {(file: import('../schema/values.js').Scope) => void} [refresh]
 * @property {() => Shown[]} [broken] Inputs that stand for no value; `rest` starts with the key.
 */

/**
 * @typedef {(fields: Record<string, Field>, tools: {
 *   changed: () => void,
 *   values: () => Record<string, any>,
 *   make: (field: Field) => Control,
 * }) => Widget} WidgetFactory
 */

/**
 * What a page can say about a list or map, by its path in the schema.
 *
 * @typedef {object} ListHooks
 * @property {{ label: string, render: (row: Row) => string | Node, always?: boolean }[]} [columns] Instead of the first
 *   four fields; see docs/schema.md for `always`.
 * @property {(from: string, to: string, form: Form) => string | void} [renamed] The name of an entry was changed;
 *   returns a note for the user.
 * @property {(row: Row, form: Form) => string} [removeNote] What the question before a removal adds.
 * @property {(row: Row, form: Form) => void} [opened]
 * @property {(form: Form) => void} [closed]
 */

/**
 * @typedef {object} Options
 * @property {(file: any, extras: Record<string, any>) => Problem[]} [rules] The checks that need more than one field.
 * @property {(file: any) => Problem[]} [unchecked] What others find in the file, such as keys the schema does not
 *   know; a problem at a path the form has one for already is left out.
 * @property {Record<string, WidgetFactory>} [widgets]
 * @property {Record<string, ListHooks>} [lists]
 * @property {Record<string, (file: any) => string[]>} [suggestions] The values for `suggest`.
 * @property {Record<string, Entry>} [extras] Fields that are no keys of the file, such as its name.
 * @property {(loaded: any) => Record<string, any>} [fixed] Values of keys without an input, for the content of the
 *   loaded file, {} or undefined for a new one.
 * @property {(values: any) => Record<string, any>} [given] What conditions take for keys of the file without a value,
 *   such as the type that comes with a preset.
 * @property {number} [level] Of the headings of the sections; 2 if not given.
 * @property {() => void} [changed] The user changed an entry of a list or a widget.
 */

/**
 * What the controls share.
 *
 * @typedef {object} Context
 * @property {Form | null} form
 * @property {boolean} drafts Whether `get` includes the entries that are being edited.
 * @property {Record<string, WidgetFactory>} widgets
 * @property {Record<string, ListHooks>} lists
 * @property {(field: Field, scope: Scope) => Control} make
 * @property {(fields: Record<string, Field>, sections: Section[], scope: Scope) => ReturnType<typeof createKeys>} keys
 * @property {(name: string) => string} suggestionsId
 * @property {() => void} update
 * @property {() => void} changed
 * @property {(mark: () => void) => void} afterLeaving
 */

/** @typedef {SchemaForm} Form */

const SUGGESTIONS_PREFIX = 'cfg-suggest-';
const TYPES = { checkbox: 'b', number: 'f' };

/* a field that is no key of the file, described like one */
const extraField = (kind, name, { when, ...entry }) => ({
	...entry,
	path: name,
	type: TYPES[entry.control] || 's',
	textKeys: [`${kind}.${name}`],
	when: when ? [when].flat() : [],
});

const describeExtras = (kind, extras = {}) =>
	Object.fromEntries(Object.entries(extras).map(([name, entry]) => [name, extraField(kind, name, entry)]));

/** @param {Problem} problem @returns {Shown} */
const shownOf = ({ path, text, blocks, ofName, group }) => ({ rest: path, text, blocks, ofName, group });

/* Runs what follows from leaving a field. While the mouse button is down it
   waits: a message that moves the page would move the button away from under
   the pointer, and the click would be lost. */
function leaving(element, update) {
	let isDown = false;
	const waiting = [];
	const run = () => {
		isDown = false;
		if (!waiting.length) return;
		for (const mark of waiting.splice(0)) mark();
		update();
	};
	element.addEventListener('pointerdown', () => {
		isDown = true;
	});
	for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => setTimeout(run));
	return (mark) => {
		waiting.push(mark);
		if (!isDown) setTimeout(run);
	};
}

/* the lists of suggestions in the page; a list is written only when it has
   changed, as that closes an open one */
function suggester(suggestions = {}) {
	const used = new Map();
	return {
		id(name) {
			const id = SUGGESTIONS_PREFIX + name;
			if (!used.has(name)) {
				used.set(name, '');
				datalist(id, []);
			}
			return id;
		},
		update(file) {
			for (const [name, before] of used) {
				const values = suggestions[name]?.(file) || [];
				const now = values.join('\n');
				if (now === before) continue;
				used.set(name, now);
				datalist(SUGGESTIONS_PREFIX + name, values);
			}
		},
	};
}

/* a file that is a map: one control, in the first section */
function createRoot(schema, ctx, scope) {
	const control = ctx.make(schema.root, scope);
	const sections = schema.sections.slice(0, 1).map((section) => createSection(section, { level: 2, prefix: '' }));
	sections[0]?.body.append(control.element);
	return {
		...control,
		element: sections[0]?.element || control.element,
		children: [{ keys: [''], control }],
		sections,
		show(saved, drafted) {
			control.show(saved, drafted);
			const value = control.get();
			const holds = sections[0]
				? summaryOf(sections[0].section, [{ field: schema.root, value, filled: value.length > 0 }])
				: '';
			sections[0]?.update({ filled: value.length > 0, problems: saved.length, holds });
		},
		extras: () => ({}),
		setExtras: () => {},
		arrange() {
			for (const { element, section, state } of sections)
				element.open = section.open || state.problems > 0 || !!schema.root.required;
		},
	};
}

/** The form of a file; made by `createForm`. */
class SchemaForm {
	/** the parsed file the values are from */
	#loaded;
	#touched = false;
	#isLoading = false;
	#schema;
	#options;
	#extraFields;
	#suggestions;
	/** @type {Scope} */
	#scope;
	/** @type {Context} */
	#ctx;
	#root;

	/** @param {Schema} schema @param {Options} options */
	constructor(schema, options) {
		this.#schema = schema;
		this.#options = options;
		this.#extraFields = describeExtras(schema.kind, options.extras);
		this.#suggestions = suggester(options.suggestions);
		this.element = el('div', { class: 'cfg-schema-form' });
		this.#scope = { draft: false, revealed: false, values: () => (schema.root.fields ? this.#root.get() : {}) };
		this.#ctx = this.#context();
		const layout = { level: options.level ?? 2, prefix: '', box: 'cfg-form', extras: this.#extraFields };
		this.#root = schema.root.fields
			? createKeys(schema.root.fields, schema.sections, this.#ctx, this.#scope, layout)
			: createRoot(schema, this.#ctx, this.#scope);
		if (this.#root.sections.length > 1) this.element.append(this.#sectionTools());
		this.element.append(this.#root.element);
		for (const type of ['input', 'change']) {
			this.element.addEventListener(type, () => {
				this.#touched = true;
			});
		}
		this.update();
		this.#root.arrange();
	}

	/* opens or closes every section at once, those of the open entries as well */
	#sectionTools() {
		const all = (open) => () => {
			for (const section of this.element.querySelectorAll('details.cfg-section')) {
				/** @type {HTMLDetailsElement} */ (section).open = open;
			}
		};
		return el('div', { class: 'cfg-section-tools' }, [
			button(t('form.section.openAll'), all(true)),
			button(t('form.section.closeAll'), all(false)),
		]);
	}

	/** @returns {Context} */
	#context() {
		const { widgets = {}, lists = {}, changed } = this.#options;
		const leave = leaving(this.element, () => this.update());
		/** @type {Context} */
		const ctx = {
			form: this,
			drafts: false,
			widgets,
			lists,
			make: (field, scope) => CONTROLS[field.control](field, ctx, scope),
			keys: (fields, sections, scope) =>
				createKeys(fields, sections, ctx, scope, { level: 3, prefix: 'section-', box: 'cfg-fields' }),
			suggestionsId: this.#suggestions.id,
			update: () => this.update(),
			changed: () => {
				this.#touched = true;
				changed?.();
			},
			// going through an untouched form with the keyboard is no input
			afterLeaving: (mark) => {
				if (this.#touched) leave(mark);
			},
		};
		return ctx;
	}

	/* the values of the fields and those the page sets itself */
	#valuesOf() {
		const values = this.#root.get();
		const { fixed } = this.#options;
		return fixed ? { ...values, ...fixed(this.#loaded) } : values;
	}

	#contentOf(drafts) {
		this.#ctx.drafts = drafts;
		try {
			const values = this.#valuesOf();
			return toFile(this.#schema, values, this.#loaded, this.#options.given?.(values));
		} finally {
			this.#ctx.drafts = false;
		}
	}

	/** @returns {Problem[]} */
	#problemsOf(file, broken) {
		const extras = this.extras();
		const at = { path: '', file: { fields: this.#extraFields, values: extras } };
		const found = [
			...checkKeys(this.#extraFields, [], extras, at),
			...checkFile(this.#schema, file, this.#options.given?.(file)),
			...(this.#options.rules?.(file, extras) || []),
		];
		const more = (this.#options.unchecked?.(file) || []).filter(
			({ path }) => !found.some((item) => item.path === path),
		);
		// what is typed there is no value, not a missing one
		return [...broken, ...[...found, ...more].filter(({ path }) => !broken.some((item) => item.path === path))];
	}

	/** The sections of the page in their order, each with its element, its body and its state. */
	get sections() {
		return this.#root.sections;
	}

	/**
	 * Brings what the form shows up to date and returns the problems of the
	 * file with their places, the names of the groups and entries they are in.
	 */
	update() {
		if (this.#isLoading) return [];
		const { fields } = this.#schema.root;
		const root = this.#root;
		const values = fields ? root.get() : {};
		root.refresh?.(fields ? { fields, values, given: this.#options.given?.(values) } : { fields: {}, values });
		const { file } = this.#contentOf(false);
		this.#suggestions.update(file);
		const broken = root.broken().map(({ rest, text }) => ({ path: rest, text, blocks: true }));
		const saved = this.#problemsOf(file, broken);
		const drafted = root.pending() ? this.#problemsOf(this.#contentOf(true).file, broken) : saved;
		root.show(saved.map(shownOf), drafted.map(shownOf));
		return saved.map((problem) => ({ ...problem, place: placeOf(this.#schema, file, problem.path) }));
	}

	/**
	 * Fills the form.
	 *
	 * @param {any} obj The content of a file, {} for a new one.
	 * @param {{ reveal?: boolean }} [how] `reveal`: shows the problems at once, for a file that exists.
	 */
	load(obj, { reveal = false } = {}) {
		this.#loaded = obj;
		this.#touched = reveal;
		this.#scope.revealed = reveal;
		this.#isLoading = true;
		try {
			this.#root.set(toForm(this.#schema, obj));
		} finally {
			this.#isLoading = false;
		}
		this.update();
		this.#root.arrange();
	}

	/** Shows every problem, also those of fields the user has not left yet. */
	reveal() {
		this.#scope.revealed = true;
		this.update();
	}

	/** @returns {{ file: any, leftOut: string[] }} the content of the file, see `toFile` */
	content() {
		return this.#contentOf(false);
	}

	/**
	 * The problems of the file, which are shown at their fields as well.
	 * `text` names the group or entry it is in, `field` is the input it is
	 * about, `reveal` opens the entry that holds the input and returns it.
	 */
	problems() {
		return this.update().map(({ path, text, place }) => ({
			path,
			text: [...place, text].join(': '),
			field: this.find(path),
			reveal: () => this.find(path, true),
		}));
	}

	/** What a condition keeps out of the file, as texts for the user. */
	notes() {
		return this.content().leftOut.map((path) => t('form.leftOut', { path }));
	}

	/**
	 * The control of a key of the file or of an extra field; '' for the one
	 * of a file that is a map.
	 *
	 * @param {string} key
	 * @returns {Control}
	 */
	at(key) {
		const child = this.#root.children.find(({ keys }) => keys.includes(key));
		if (!child) throw new RangeError(`the form has no field “${key}”`);
		return child.control;
	}

	/** The values of the fields as they are shown: also a default that was entered, and those of hidden fields. */
	values() {
		return this.#root.get();
	}

	/** @param {string} id */
	section(id) {
		return this.sections.find((section) => section.id === id) || null;
	}

	/**
	 * The input for a path. For an entry that is not open it is its row,
	 * unless `open` opens the entry and the sections around the input.
	 *
	 * @param {string} path
	 */
	find(path, open = false) {
		const found = this.#root.find(path, open);
		if (open) openAround(found);
		return found;
	}

	/** The values of the extra fields. */
	extras() {
		return this.#root.extras();
	}

	/** @param {Record<string, any>} values */
	setExtras(values) {
		this.#root.setExtras(values);
		this.update();
	}
}

/**
 * Builds the form of a file.
 *
 * @param {Schema} schema
 * @param {Options} [options]
 */
export const createForm = (schema, options = {}) => new SchemaForm(schema, options);
