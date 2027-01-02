/* openLitfass config: the page of sources/<name>.json: what the form built
   from the schema cannot know about a source. */
import { button, el } from '../../elements.js';
import { schemaPage } from '../../form/page.js';
import { autoFill, getValue } from '../../formfields.js';
import { knownCategories, knownPlaces } from '../../instancerefs.js';
import { fileStem, slug } from '../../strings.js';
import { t } from '../../texts/t.js';
import { givenByPreset, preparePresets, presets, presetWidget } from './presets.js';
import { variablesOf } from './requests.js';
import { sourceRules } from './rules.js';
import { SOURCE_TEMPLATES } from './templates.js';
import { sourceTestPanel } from './testpanel.js';
import { denyWidget, familyFriendlyWidget } from './widgets.js';

const setFileName = (ctx, name) => {
	ctx.form.setExtras({ file_name: name });
	if (name) ctx.auto.keep();
	else ctx.auto.reset();
};

/* replaces the content of the form with the example of the chosen type */
function fillExample(ctx) {
	const { type, url, steps } = ctx.form.content().file;
	const label = t(`source.type.choice.${type}`);
	if ((url || steps) && !window.confirm(`Replace the current fields with the example for “${label}”?`)) return;
	ctx.load(structuredClone(SOURCE_TEMPLATES[type]));
	setFileName(ctx, '');
	ctx.form.find('label').dispatchEvent(new Event('input', { bubbles: true }));
}

/* the button below the URL, for a type that is chosen */
function addExample(ctx) {
	const box = el('p', { class: 'cfg-template' }, [button('Fill in the example for this type', () => fillExample(ctx))]);
	ctx.form.at('url').element.after(box);
	return (type) => {
		box.hidden = !Object.hasOwn(SOURCE_TEMPLATES, type ?? '');
	};
}

/* names the keys of the file that override its preset */
function showKept(ctx, file) {
	const { fields } = ctx.version.schema('source').root;
	const keys = Object.keys(file).filter((key) => fields[key]?.when.some((one) => one.key === 'preset' && one.keep));
	const note = ctx.main.querySelector('[data-cfg-preset-kept]');
	note.hidden = !file.preset || !keys.length;
	note.textContent = t('source.preset.kept', { keys: keys.join(', ') });
}

const firstOf = (value, keys) => keys.map((key) => value?.[key]).find(Boolean) ?? '';

/* the path is often named like its target, so its row says what it is */
const pathText = (value) => {
	const path = firstOf(value, ['path', 'amountPath']);
	return path && `${t('source.mapping.target.path.label')}: ${path}`;
};

const spec = schemaPage({
	kind: 'source',
	folder: 'sources/',
	file: (_obj, ctx) => `${fileStem(ctx.form.extras().file_name) || 'source'}.json`,
	rules: (file, extras) => sourceRules(file, extras, { presets, categories: knownCategories(), places: knownPlaces() }),
	given: givenByPreset,
	widgets: { preset: presetWidget, deny: denyWidget, familyFriendly: familyFriendlyWidget },
	suggestions: { stepVariables: (file) => [...variablesOf(file), 'months'] },
	lists: {
		steps: {
			columns: [
				{
					label: t('source.steps.*.collect.label'),
					render: ({ value }) => (value.collect || []).map(({ key }) => key).join(', '),
				},
			],
		},
		mapping: {
			columns: [
				{ label: t('source.mapping.target.path.label'), render: ({ value }) => pathText(value), always: true },
				{ label: t('source.mapping.target.template.label'), render: ({ value }) => firstOf(value, ['template']) },
				{ label: t('source.mapping.target.default.label'), render: ({ value }) => firstOf(value, ['default']) },
			],
		},
		categoryRules: {
			columns: [{ label: t('source.categoryRules.*.category.label'), render: ({ value }) => value.category || '' }],
		},
	},
	extras: { file_name: { section: 'basics', control: 'text', required: true, pattern: '[A-Za-z0-9_.-]+' } },
	ready(ctx) {
		// the style sheet puts short fields side by side on this page only
		ctx.form.element.dataset.kind = 'source';
		// an extra field stands first in its section; the file name follows the source name
		ctx.form.at('name').element.after(ctx.form.at('file_name').element);
		// the label makes the file name until the user types one
		ctx.auto = autoFill(ctx.main, 'label', 'file_name', () => slug(getValue(ctx.main, 'label')));
		ctx.showExample = addExample(ctx);
		ctx.showExample();
		ctx.sourceTest = sourceTestPanel(ctx.main);
	},
	changed(file, ctx) {
		ctx.showExample(file.type);
		showKept(ctx, file);
		ctx.sourceTest?.update(file);
	},
	meta: (ctx) => ({ file: ctx.form.extras().file_name }),
	restore(ctx, meta) {
		if (meta.file) setFileName(ctx, meta.file);
	},
	imported: (ctx, name) => setFileName(ctx, fileStem(name)),
	cleared: (ctx) => setFileName(ctx, ''),
});

// the type of a source with a preset is known only with the presets
const { prepare } = spec;
spec.prepare = async () => {
	await Promise.all([prepare(), preparePresets()]);
};

export { spec };
