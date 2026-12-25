/* openLitfass config: the page of sources/<name>.json. */
import { button, el } from '../../elements.js';
import { autoFill, decorate, field, formOf, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { instanceDatalists } from '../../instancerefs.js';
import { isEmpty, ordered, setPath } from '../../objects.js';
import { fileStem, slug } from '../../strings.js';
import { listEditors } from './editors.js';
import {
	DEPRECATED,
	hasHours,
	PRESET_KEEP,
	SOURCE_BY_TYPE,
	SOURCE_COMMON,
	SOURCE_FILTERS,
	SOURCE_HOURS,
	SOURCE_ORDER,
	sourceFields,
	TYPES,
} from './fields.js';
import { categorySettings, loadCategorySettings, sourceFilters } from './filters.js';
import { PRICE } from './mappingfields.js';
import { presetOption, renderPresetParams, setUpPresets } from './presets.js';
import { SOURCE_FOREACH, SOURCE_LIMITS } from './requestfields.js';
import { MAPPED_TYPES, sourceProblems, sourceRefProblems } from './rules.js';
import { presetName, showSection, showSections, sourceType } from './sections.js';
import { stepEditors } from './steps.js';
import { SOURCE_TEMPLATES } from './templates.js';
import { sourceTestPanel } from './testpanel.js';
import {
	categoryMapItems,
	extractItems,
	extractMap,
	mappingOf,
	matchItems,
	presetParams,
	ruleItems,
	unknownForEach,
} from './values.js';

const FILE_NAME_HINT = {
	name: 'file_name',
	hint: 'Without .json. The file name is the source name unless “Source name” is set; keep it stable.',
};

/* the fields of the main form, whatever the type */
function everyField() {
	const all = [];
	[
		SOURCE_COMMON,
		SOURCE_BY_TYPE.ical,
		SOURCE_BY_TYPE.wcs,
		SOURCE_BY_TYPE.json,
		SOURCE_BY_TYPE.html,
		SOURCE_HOURS,
		SOURCE_FILTERS,
		SOURCE_FOREACH,
		SOURCE_LIMITS,
	].forEach((list) =>
		list.forEach((d) => {
			if (all.indexOf(d) < 0) all.push(d);
		}),
	);
	return all;
}

/* the fields a file with a preset has: the preset gives type and address */
function presetFileFields() {
	return SOURCE_COMMON.filter((d) => d.key !== 'type' && d.key !== 'url').concat(
		SOURCE_HOURS,
		SOURCE_FILTERS,
		SOURCE_LIMITS,
		DEPRECATED,
	);
}

/* replaces the form's content with the example of the chosen type */
function fillExample(ctx) {
	const type = sourceType(ctx);
	if (
		(getValue(ctx.main, 'url') || ctx.steps.items().length) &&
		!window.confirm(`Replace the current fields with the example for “${type}”?`)
	)
		return;
	ctx.load(JSON.parse(JSON.stringify(SOURCE_TEMPLATES[type])));
	setValue(ctx.main, 'file_name', '');
	ctx.auto.reset();
	field(ctx.main, 'label').dispatchEvent(new Event('input', { bubbles: true }));
}

/* the type select shows the sections of its type and offers its example */
function setUpType(ctx) {
	const typeSelect = field(ctx.main, 'type');
	typeSelect.addEventListener('change', ctx.syncSections);
	typeSelect.form.addEventListener('reset', () => setTimeout(ctx.syncSections));
	typeSelect.form.appendChild(
		el('p', { class: 'cfg-template' }, [button('Fill in the example for this type', () => fillExample(ctx))]),
	);
}

function init(ctx) {
	ctx.allFields = everyField();
	ctx.categoryAttributes = {};
	ctx.forEach = {};
	instanceDatalists();
	decorate(ctx.main, DEPRECATED);
	ctx.showDeprecated = (show) => showSection(ctx.main, 'allowed-categories-deprecated', !show);
	ctx.showDeprecated(false);
	decorate(ctx.main, ctx.allFields.concat([FILE_NAME_HINT]));
	listEditors(ctx);
	stepEditors(ctx);
	ctx.auto = autoFill(ctx.main, 'label', 'file_name', () => slug(getValue(ctx.main, 'label')));
	ctx.syncSections = () => showSections(ctx.main, sourceType(ctx), presetName(ctx));
	setUpPresets(ctx);
	setUpType(ctx);
	ctx.syncSections();
	ctx.sourceTest = sourceTestPanel(ctx);
}

function buildWithPreset(ctx, preset) {
	const obj = readObject(ctx.main, presetFileFields());
	categorySettings(ctx, obj);
	obj.preset = preset;
	const params = presetParams(ctx.presetParams);
	if (!isEmpty(params)) obj.params = params;
	return ordered(sourceFilters(ctx, obj), SOURCE_ORDER);
}

function build(ctx) {
	const preset = presetName(ctx);
	if (preset) return buildWithPreset(ctx, preset);
	const type = sourceType(ctx);
	const obj = readObject(
		ctx.main,
		sourceFields(type).concat(hasHours(type) ? SOURCE_HOURS : [], SOURCE_FOREACH, SOURCE_LIMITS, DEPRECATED),
	);
	categorySettings(ctx, obj);
	obj.type = type;
	const steps = ctx.steps.items();
	if (steps.length) obj.steps = steps;
	const unknown = unknownForEach(ctx.forEach);
	Object.keys(unknown).forEach((key) => {
		setPath(obj, `forEach.${key}`, unknown[key]);
	});
	if (type === 'html') {
		const extract = extractMap(ctx.extract.items());
		if (!isEmpty(extract)) obj.extract = extract;
	}
	if (MAPPED_TYPES.indexOf(type) >= 0) {
		const mapping = mappingOf(ctx.rules.items(), readObject(formOf(ctx.main, 'amount_path'), PRICE));
		if (mapping) obj.mapping = mapping;
	}
	return ordered(sourceFilters(ctx, obj), SOURCE_ORDER);
}

/* the state a loaded file leaves next to the fields: the parameters of its
   preset and what the form keeps untouched */
function loadPresetState(ctx, obj, preset) {
	ctx.presetParams = Object.assign({}, obj.params || {});
	ctx.presetKept = [];
	ctx.forEach = (!preset && obj.forEach) || {};
	if (!preset) return;
	if (!ctx.presets[preset]) presetOption(ctx, preset, preset);
	PRESET_KEEP.forEach((key) => {
		if (key in obj) {
			ctx.extras[key] = obj[key];
			ctx.presetKept.push(key);
		}
	});
}

/* the lists of the page; a preset has no steps, values or mapping */
function loadLists(ctx, obj, preset) {
	const mapping = (!preset && obj.mapping) || {};
	ctx.collect.set([]);
	ctx.steps.set(preset ? [] : (Array.isArray(obj.steps) ? obj.steps : []).map((step) => Object.assign({}, step)));
	ctx.extract.set(preset ? [] : extractItems(obj.extract));
	ctx.rules.set(ruleItems(mapping));
	if (!preset) writeObject(formOf(ctx.main, 'amount_path'), PRICE, mapping.price || {});
	ctx.categoryMap.set(categoryMapItems(obj.categoryMap));
	ctx.categoryRules.set((Array.isArray(obj.categoryRules) ? obj.categoryRules : []).map((r) => Object.assign({}, r)));
	ctx.matches.set(matchItems(obj));
}

function load(ctx, obj) {
	const preset = typeof obj.preset === 'string' ? obj.preset : '';
	loadPresetState(ctx, obj, preset);
	setValue(ctx.main, 'preset', preset || 'none');
	writeObject(ctx.main, ctx.allFields, preset ? {} : obj);
	writeObject(ctx.main, presetFileFields(), obj);
	loadCategorySettings(ctx, obj);
	if (preset || TYPES.indexOf(obj.type) < 0) setValue(ctx.main, 'type', 'ical');
	renderPresetParams(ctx);
	loadLists(ctx, obj, preset);
	ctx.syncSections();
}

function validate(obj, ctx) {
	const problems = sourceProblems(obj, {
		stem: fileStem(getValue(ctx.main, 'file_name')),
		preset: ctx.presets[obj.preset],
		presetsLoaded: ctx.presetsLoaded,
		pendingVariables: ctx.stepDirty && ctx.collect.items().length > 0,
	});
	return problems.concat(sourceRefProblems(obj));
}

const spec = {
	folder: 'sources/',
	file: (_obj, ctx) => `${fileStem(getValue(ctx.main, 'file_name')) || 'source'}.json`,
	keys: () => SOURCE_ORDER,
	drop: ['status'],
	/* a line beside the JSON */
	note: 'The “status” block that “fetch” writes into the file is left out; it is written again on the next run.',
	init: init,
	changed: (obj, ctx) => {
		if (ctx.sourceTest) ctx.sourceTest.update(obj);
	},
	build: build,
	load: load,
	meta: (ctx) => ({ file: getValue(ctx.main, 'file_name') }),
	restore: (ctx, meta) => {
		if (meta.file) {
			setValue(ctx.main, 'file_name', meta.file);
			ctx.auto.keep();
		}
	},
	imported: (ctx, name) => {
		setValue(ctx.main, 'file_name', fileStem(name));
		ctx.auto.keep();
	},
	cleared: (ctx) => ctx.auto.reset(),
	validate: validate,
};

export { spec };
