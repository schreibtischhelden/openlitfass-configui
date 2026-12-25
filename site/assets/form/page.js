/* The page spec (assets/pageshell.js) of a kind of file whose form is built
   from the schema. docs/schema.md, "The form of a page", shows how a page
   uses it. */
import * as CORE from '../corecheck.js';
import { knownCategories, knownDayLists, knownPlaces } from '../instancerefs.js';
import { fieldSentence, fileText } from '../pagefile.js';
import { load } from '../schema/versions.js';
import { schema as instanceSchema } from '../workspace.js';
import { createForm } from './form.js';

/** @typedef {import('./form.js').Options} FormOptions */

const MOUNT = '[data-cfg-form]';

/* what a field with `suggest` offers unless the page says otherwise */
const SUGGESTIONS = {
	categories: () => knownCategories()?.names || [],
	places: () => knownPlaces()?.names || [],
	dayLists: () => knownDayLists()?.names || [],
	timezones: () => Intl.supportedValuesOf?.('timeZone') || [],
};

/* moves the texts of the page that belong to a section below its heading */
function placeTexts(main, form) {
	for (const text of main.querySelectorAll('[data-cfg-text]')) {
		const section = form.section(text.dataset.cfgText);
		if (section) section.body.before(text);
		// a section the format of the instance does not have
		else text.hidden = true;
	}
}

/**
 * The page spec of a kind of file. Everything besides the options of the
 * form goes into the spec as it is: `folder`, `file`, `drop`, `changed`,
 * `imported`, `meta`, `restore`, `cleared` (assets/pagestate.js). `ctx.form`
 * is the form, `ctx.version` the version of the schema it is built from:
 * that of the loaded instance, as load() of assets/schema/versions.js
 * returns it.
 *
 * @param {Pick<FormOptions, 'rules' | 'widgets' | 'lists' | 'suggestions' | 'extras' | 'fixed' | 'given'> &
 *   { kind: string, ready?: (ctx: any) => void, [hook: string]: any }} options
 *   `ready` is called once, when the form is in the page and still empty.
 */
export function schemaPage(options) {
	const { kind, rules, widgets = {}, lists, suggestions, extras, fixed, given, ready, ...hooks } = options;
	/** @type {import('../schema/resolve.js').Schema} */
	let schema;
	/** @type {Awaited<ReturnType<typeof load>>} */
	let version;
	let emptyText = '';
	return {
		...hooks,
		get file() {
			return hooks.file ?? schema.file;
		},
		/** the names of the widgets, for the completeness test */
		widgets: Object.keys(widgets),
		async prepare() {
			version = await load(instanceSchema().id);
			schema = version.schema(kind);
		},
		init(ctx) {
			ctx.version = version;
			const mount = ctx.main.querySelector(MOUNT);
			if (!mount) throw new Error(`the page of ${kind} has no element ${MOUNT}`);
			ctx.form = createForm(schema, {
				rules,
				// unknown keys stand in the result bar, or at their entry
				unchecked: (file) =>
					CORE.fieldIssues(kind, file, version.core).map(({ path, text }) => ({
						path,
						text: fieldSentence(kind, text),
					})),
				widgets,
				lists,
				extras,
				fixed,
				given,
				suggestions: { ...SUGGESTIONS, ...suggestions },
				changed() {
					ctx.touched = true;
					ctx.refresh();
				},
			});
			mount.append(ctx.form.element);
			placeTexts(ctx.main, ctx.form);
			emptyText = fileText(ctx.form.content().file);
			ready?.(ctx);
		},
		// the form reports what corecheck.js says about the fields
		checksFields: true,
		reveal: (ctx) => ctx.form.reveal(),
		// every key of the file is in the content of the form, known or not
		keys: (obj) => Object.keys(obj),
		build: (ctx) => ctx.form.content().file,
		load(ctx, obj) {
			const isFile = !!ctx.bound || fileText(obj) !== emptyText;
			ctx.form.load(obj, { reveal: isFile && Object.keys(obj).length > 0 });
		},
		validate: (_obj, ctx) => ctx.form.problems(),
		notes: (ctx) => ctx.form.notes(),
	};
}
