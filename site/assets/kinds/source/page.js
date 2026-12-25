/* openLitfass config: the page of sources/<name>.json. */
import { loadPresets } from '../../corepresets.js';
import { button, el } from '../../elements.js';
import { autoFill, decorate, field, formOf, getValue, readObject, setValue, writeObject } from '../../formfields.js';
import { instanceDatalists } from '../../instancerefs.js';
import { listEditor } from '../../listeditor.js';
import { isEmpty, ordered, setPath } from '../../objects.js';
import { RE } from '../../patterns.js';
import { fileStem, slug } from '../../strings.js';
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
import {
	BOOL_TARGETS,
	CATEGORY_MAP,
	CATEGORY_RULE,
	EXTRACT,
	EXTRACT_ORDER,
	FORMAT_TARGETS,
	MATCH,
	PRICE,
	RULE,
	RULE_ORDER,
	TARGETS,
} from './mappingfields.js';
import { SOURCE_FOREACH, SOURCE_LIMITS } from './requestfields.js';
import { requestProblems, WHOLE_PLACEHOLDER } from './requests.js';
import { authEnvProblems, sourceRefProblems } from './rules.js';
import { presetName, showSection, showSections, sourceType } from './sections.js';
import { stepEditors } from './steps.js';
import { SOURCE_TEMPLATES } from './templates.js';
import { sourceTestPanel } from './testpanel.js';

const spec = {
	folder: 'sources/',
	file: (_obj, ctx) => `${fileStem(getValue(ctx.main, 'file_name')) || 'source'}.json`,
	keys: () => SOURCE_ORDER,
	drop: ['status'],
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	init: (ctx) => {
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
		ctx.allFields = all;
		ctx.categoryAttributes = {};
		ctx.forEach = {};
		instanceDatalists();
		decorate(ctx.main, DEPRECATED);
		ctx.showDeprecated = (show) => showSection(ctx.main, 'allowed-categories-deprecated', !show);
		ctx.showDeprecated(false);
		decorate(
			ctx.main,
			all.concat([
				{
					name: 'file_name',
					hint: 'Without .json. The file name is the source name unless “Source name” is set; keep it stable.',
				},
			]),
		);
		ctx.extract = listEditor(ctx, {
			anchor: 'value_name',
			descs: EXTRACT,
			key: 'name',
			empty: 'No values yet. Add one per piece of information: title, date, time, link, …',
			columns: [
				{ label: 'Name', render: (x) => el('code', { text: x.name }) },
				{ label: 'Selector', render: (x) => x.selector || '(container)' },
				{
					label: 'Details',
					render: (x) =>
						['attr', 'html', 'all', 'skip', 'regex']
							.filter((k) => x[k] !== undefined)
							.map((k) => (x[k] === true ? k : `${k} ${x[k]}`))
							.join(', '),
				},
			],
			check: (x) => (/^[\w.-]+$/.test(x.name) ? '' : 'Use letters, digits, “_”, “-” and “.” for the name.'),
		});
		ctx.rules = listEditor(ctx, {
			anchor: 'target_field',
			descs: RULE,
			key: 'target',
			empty: 'No rules yet. An event needs at least a title and a date (start, date or dateRange).',
			columns: [
				{ label: 'Field', render: (r) => el('code', { text: r.target }) },
				{
					label: 'Rule',
					render: (r) =>
						['path', 'template', 'regex', 'format', 'default', 'equals']
							.filter((k) => r[k] !== undefined)
							.map((k) => `${k}: ${r[k]}`)
							.join(' · '),
				},
			],
			check: (r) => {
				if (r.target === 'price') return 'Use the form “Price” below for the price.';
				const bool = BOOL_TARGETS.indexOf(r.target) >= 0;
				if (bool && (r.template || r.regex || r.format || r.default))
					return 'Attributes only take a path and “equals”.';
				if (!bool && r.equals) return '“equals” is only for attributes.';
				if (r.format && FORMAT_TARGETS.indexOf(r.target) < 0) return '“format” is only for start, end and endDate.';
				if (!r.path && !r.template && !r.default) return 'Give a path, a template or a default.';
				return '';
			},
		});
		ctx.categoryMap = listEditor(ctx, {
			anchor: 'source_category',
			descs: CATEGORY_MAP,
			key: 'from',
			empty: 'No translations. Unmapped categories are kept as they are.',
			columns: [
				{ label: 'Source', render: (m) => m.from },
				{ label: 'Instance', render: (m) => m.to || '' },
			],
			check: (m) => (m.to ? '' : 'Give the instance’s category.'),
		});
		ctx.categoryRules = listEditor(ctx, {
			anchor: 'match_pattern',
			descs: CATEGORY_RULE,
			key: null,
			label: (r) => `${r.field} ${r.regex} → ${r.category}`,
			empty: 'No rules: categories come from the source and the category map.',
			columns: [
				{ label: 'Field', render: (r) => r.field },
				{ label: 'Regex', render: (r) => el('code', { text: r.regex || '' }) },
				{ label: 'Category', render: (r) => r.category || '' },
			],
			check: (r) => (r.category?.trim() ? '' : 'Give the category the rule sets.'),
		});
		ctx.matches = listEditor(ctx, {
			anchor: 'pattern',
			descs: MATCH,
			key: null,
			label: (m) => `${m.kind} ${m.field} ${m.regex}`,
			empty: 'No rules: every event is kept.',
			columns: [
				{ label: 'Rule', render: (m) => m.kind },
				{ label: 'Field', render: (m) => m.field },
				{ label: 'Regex', render: (m) => el('code', { text: m.regex || '' }) },
			],
		});
		stepEditors(ctx);
		ctx.auto = autoFill(ctx.main, 'label', 'file_name', () => slug(getValue(ctx.main, 'label')));
		const sync = () => showSections(ctx.main, sourceType(ctx), presetName(ctx));
		ctx.syncSections = sync;

		ctx.presets = {};
		ctx.presetsLoaded = false;
		ctx.presetParams = {};
		ctx.presetKept = [];
		const presetSelect = field(ctx.main, 'preset');
		const paramsBox = ctx.main.querySelector('[data-cfg-preset-params]');
		ctx.presetOption = (name, label) => {
			let option = Array.prototype.find.call(presetSelect.options, (o) => o.value === name);
			if (!option) {
				option = el('option', { value: name });
				presetSelect.appendChild(option);
			}
			option.textContent = label;
		};
		ctx.renderPresetParams = () => {
			if (!paramsBox) return;
			paramsBox.textContent = '';
			const name = presetName(ctx);
			if (!name) return;
			const preset = ctx.presets[name];
			if (!preset) {
				paramsBox.appendChild(
					el('p', {
						class: 'cfg-hint',
						text: ctx.presetsLoaded
							? 'This version of the config UI doesn’t know the preset “' +
								name +
								'”. Its parameters are kept as they are.'
							: 'Loading the presets…',
					}),
				);
				return;
			}
			paramsBox.appendChild(el('p', { class: 'cfg-hint', text: preset.description }));
			const form = el('form', { class: 'cfg-preset-form', onsubmit: (event) => event.preventDefault() });
			Object.keys(preset.params || {}).forEach((key) => {
				const def = preset.params[key];
				const id = `cfg-preset-param-${key}`;
				const input = el('input', {
					type: 'text',
					id: id,
					name: `preset_param_${key}`,
					autocomplete: 'off',
					spellcheck: 'false',
				});
				input.value = ctx.presetParams[key] || '';
				if (def.example || def.default) input.setAttribute('placeholder', def.example || def.default);
				if (def.required) input.required = true;
				input.addEventListener('input', () => {
					ctx.presetParams[key] = input.value;
				});
				const hint = [def.description, def.default ? `Default: ${def.default}.` : ''].filter(Boolean).join(' ');
				form.appendChild(el('label', { for: id, text: (def.label || key) + (def.required ? '*' : '') }));
				form.appendChild(input);
				if (hint) {
					const small = el('small', { class: 'cfg-hint', id: `${id}-hint`, text: hint });
					input.setAttribute('aria-describedby', small.id);
					form.appendChild(small);
				}
			});
			paramsBox.appendChild(form);
			if (ctx.presetKept.length) {
				paramsBox.appendChild(
					el('p', {
						class: 'cfg-hint',
						text: `Kept from the loaded file as overrides of the preset: ${ctx.presetKept.join(', ')}.`,
					}),
				);
			}
		};
		presetSelect.addEventListener('change', () => {
			ctx.renderPresetParams();
			sync();
		});
		loadPresets().then((list) => {
			list.forEach((p) => {
				ctx.presets[p.name] = p;
				ctx.presetOption(p.name, p.label || p.name);
			});
			ctx.presetsLoaded = true;
			ctx.renderPresetParams();
			ctx.refresh();
		});

		const typeSelect = field(ctx.main, 'type');
		typeSelect.addEventListener('change', sync);
		typeSelect.form.addEventListener('reset', () => setTimeout(sync));
		const bar = el('p', { class: 'cfg-template' }, [
			button('Fill in the example for this type', () => {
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
			}),
		]);
		typeSelect.form.appendChild(bar);
		sync();
		ctx.sourceTest = sourceTestPanel(ctx);
	},
	changed: (obj, ctx) => {
		if (ctx.sourceTest) ctx.sourceTest.update(obj);
	},
	build: (ctx) => {
		const preset = presetName(ctx);
		if (preset) {
			const obj = readObject(
				ctx.main,
				SOURCE_COMMON.filter((d) => d.key !== 'type' && d.key !== 'url').concat(
					SOURCE_HOURS,
					SOURCE_FILTERS,
					SOURCE_LIMITS,
					DEPRECATED,
				),
			);
			categorySettings(ctx, obj);
			obj.preset = preset;
			const params = {};
			Object.keys(ctx.presetParams).forEach((key) => {
				const value = String(ctx.presetParams[key] || '').trim();
				if (value) params[key] = value;
			});
			if (!isEmpty(params)) obj.params = params;
			return ordered(sourceFilters(ctx, obj), SOURCE_ORDER);
		}
		const type = sourceType(ctx);
		const obj = readObject(
			ctx.main,
			sourceFields(type).concat(hasHours(type) ? SOURCE_HOURS : [], SOURCE_FOREACH, SOURCE_LIMITS, DEPRECATED),
		);
		categorySettings(ctx, obj);
		obj.type = type;
		const steps = ctx.steps.items();
		if (steps.length) obj.steps = steps;
		// keys of a loaded forEach the form does not know
		Object.keys(ctx.forEach)
			.filter((key) => ['var', 'param', 'batch'].indexOf(key) < 0)
			.forEach((key) => {
				setPath(obj, `forEach.${key}`, ctx.forEach[key]);
			});
		if (type === 'html') {
			const extract = {};
			ctx.extract.items().forEach((x) => {
				const rule = ordered(Object.assign({}, x), EXTRACT_ORDER);
				delete rule.name;
				const keys = Object.keys(rule);
				extract[x.name] = keys.length === 1 && keys[0] === 'selector' ? rule.selector : rule;
			});
			if (!isEmpty(extract)) obj.extract = extract;
		}
		if (['rss', 'json', 'html'].indexOf(type) >= 0) {
			const mapping = {};
			ctx.rules.items().forEach((r) => {
				const rule = ordered(
					Object.assign({}, r),
					BOOL_TARGETS.indexOf(r.target) >= 0 ? ['path', 'equals'] : RULE_ORDER,
				);
				delete rule.target;
				mapping[r.target] = rule;
			});
			const price = readObject(formOf(ctx.main, 'amount_path'), PRICE);
			if (!isEmpty(price)) mapping.price = price;
			if (!isEmpty(mapping)) obj.mapping = ordered(mapping, TARGETS);
		}
		return ordered(sourceFilters(ctx, obj), SOURCE_ORDER);
	},
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	load: (ctx, obj) => {
		const preset = typeof obj.preset === 'string' ? obj.preset : '';
		ctx.presetParams = Object.assign({}, obj.params || {});
		ctx.presetKept = [];
		ctx.forEach = (!preset && obj.forEach) || {};
		ctx.collect.set([]);
		ctx.steps.set(preset ? [] : (Array.isArray(obj.steps) ? obj.steps : []).map((step) => Object.assign({}, step)));
		if (preset) {
			if (!ctx.presets[preset]) ctx.presetOption(preset, preset);
			PRESET_KEEP.forEach((key) => {
				if (key in obj) {
					ctx.extras[key] = obj[key];
					ctx.presetKept.push(key);
				}
			});
		}
		setValue(ctx.main, 'preset', preset || 'none');
		writeObject(ctx.main, ctx.allFields, preset ? {} : obj);
		writeObject(
			ctx.main,
			SOURCE_COMMON.filter((d) => d.key !== 'type' && d.key !== 'url').concat(
				SOURCE_HOURS,
				SOURCE_FILTERS,
				SOURCE_LIMITS,
				DEPRECATED,
			),
			obj,
		);
		loadCategorySettings(ctx, obj);
		if (preset || TYPES.indexOf(obj.type) < 0) setValue(ctx.main, 'type', 'ical');
		ctx.renderPresetParams();
		if (preset) {
			ctx.extract.set([]);
			ctx.rules.set([]);
			ctx.categoryMap.set(
				Object.keys(obj.categoryMap || {}).map((from) => ({ from: from, to: obj.categoryMap[from] })),
			);
			ctx.categoryRules.set(
				(Array.isArray(obj.categoryRules) ? obj.categoryRules : []).map((r) => Object.assign({}, r)),
			);
			ctx.matches.set(
				(obj.include || [])
					.map((m) => Object.assign({ kind: 'include' }, m))
					.concat((obj.exclude || []).map((m) => Object.assign({ kind: 'exclude' }, m))),
			);
			ctx.syncSections();
			return;
		}
		ctx.extract.set(
			Object.keys(obj.extract || {}).map((name) => {
				const rule = obj.extract[name];
				return Object.assign({ name: name }, typeof rule === 'string' ? { selector: rule } : rule);
			}),
		);
		const mapping = obj.mapping || {};
		ctx.rules.set(
			Object.keys(mapping)
				.filter((t) => t !== 'price')
				.map((t) => Object.assign({ target: t }, mapping[t])),
		);
		writeObject(formOf(ctx.main, 'amount_path'), PRICE, mapping.price || {});
		ctx.categoryMap.set(Object.keys(obj.categoryMap || {}).map((from) => ({ from: from, to: obj.categoryMap[from] })));
		ctx.categoryRules.set((Array.isArray(obj.categoryRules) ? obj.categoryRules : []).map((r) => Object.assign({}, r)));
		ctx.matches.set(
			(obj.include || [])
				.map((m) => Object.assign({ kind: 'include' }, m))
				.concat((obj.exclude || []).map((m) => Object.assign({ kind: 'exclude' }, m))),
		);
		ctx.syncSections();
	},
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
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	validate: (obj, ctx) => {
		const p = [];
		const stem = fileStem(getValue(ctx.main, 'file_name'));
		if (!stem) p.push('Give the file a name.');
		else if (!/^[A-Za-z0-9_.-]+$/.test(stem))
			p.push('The file name should only contain letters, digits, “-”, “_” and “.”.');
		if (/\.example$/i.test(stem)) p.push('Files ending in .example.json are templates and are not loaded.');
		if ((obj.ignoreRobots || obj.ignoreTdm || obj.ignoreNoindex) && !obj.permission)
			p.push('An Ignore box is ticked: record in Permission who allowed it and when.');
		p.push(...authEnvProblems(obj));
		if (obj.categories) p.push('“Allowed categories” is deprecated: use the category filter instead.');
		if (obj.preset) {
			const preset = ctx.presets[obj.preset];
			if (!preset && ctx.presetsLoaded)
				p.push(`The core of this config UI has no preset “${obj.preset}”; check the name or the core version.`);
			const params = obj.params || {};
			if (preset) {
				Object.keys(preset.params || {}).forEach((key) => {
					if (preset.params[key].required && !params[key])
						p.push(`Preset: “${preset.params[key].label || key}” is required.`);
				});
				Object.keys(params).forEach((key) => {
					if (!(key in (preset.params || {}))) p.push(`Preset: “${obj.preset}” has no parameter “${key}”.`);
				});
			}
			return p.concat(sourceRefProblems(obj));
		}
		if (!obj.url) p.push('The URL is required.');
		else if (!WHOLE_PLACEHOLDER.test(obj.url) && !RE.url.test(obj.url))
			p.push('The URL must start with https:// (or http://).');
		p.push(...requestProblems(obj));
		if (ctx.stepDirty && ctx.collect.items().length)
			p.push('The variables below “Steps” are not part of the file yet: press “Add step” or “Save changes”.');
		if (obj.homepage && !RE.url.test(obj.homepage)) p.push('The homepage must be an absolute URL.');
		if (obj.type === 'wcs' && !obj.wcsTypeIds)
			p.push('wcs: without type IDs the plugin also returns its demo classes.');
		if (obj.type === 'wcs' && obj.url && /admin-ajax/.test(obj.url))
			p.push('wcs: the URL is the site’s base URL, not the admin-ajax.php endpoint.');
		if (obj.area) {
			const a = obj.area;
			if (typeof a.lat !== 'number' || typeof a.lng !== 'number' || typeof a.radiusKm !== 'number')
				p.push('Area: give latitude, longitude and radius, or none of them.');
			else if (a.lat < -90 || a.lat > 90 || a.lng < -180 || a.lng > 180)
				p.push('Area: latitude must be between -90 and 90, longitude between -180 and 180.');
			else if (!(a.radiusKm > 0)) p.push('Area: the radius must be greater than 0.');
		}
		if (obj.type === 'openlitfass' && !(Number(obj.priority) < 0))
			p.push('openlitfass: a negative priority lets your own sources win when both report an event.');
		if (obj.type === 'html' && !obj.itemSelector) p.push('html: the item selector is required.');
		if (obj.type === 'html' && (!obj.extract || isEmpty(obj.extract)))
			p.push('html: add the values to read from each event (extract).');
		if (obj.itemSelector && /,/.test(obj.itemSelector)) p.push('Selector lists (“,”) are not supported.');
		if (['rss', 'json', 'html'].indexOf(obj.type) >= 0) {
			const m = obj.mapping || {};
			if (!m.title) p.push('The field mapping needs a rule for title.');
			const pr = m.price || {};
			if (pr.amountPath && (pr.advancePath || pr.doorPath))
				p.push(
					'Price: an amount path next to an advance or door path is ignored; the core uses only the advance and door prices and logs a warning. Clear one of them.',
				);
			if (!m.start && !m.date && !m.dateRange)
				p.push('The field mapping needs a rule for start (or date, or dateRange).');
			if (obj.type === 'rss' && m.start && m.start.path === 'pubdate')
				p.push(
					'rss: pubDate is often the date of the post, not of the event. Check a few entries against the website.',
				);
			if (obj.type === 'html' && obj.extract) {
				const names = Object.keys(obj.extract).concat(obj.sectionSelector ? ['section'] : []);
				Object.keys(m).forEach((target) => {
					const rule = m[target];
					const refs = [];
					if (rule.path) refs.push(rule.path);
					(rule.template || '').replace(/\{([^}]+)\}/g, (all, inner) => {
						inner.split('|').forEach((n) => refs.push(n.trim()));
						return all;
					});
					refs.forEach((ref) => {
						if (names.indexOf(ref) < 0) p.push(`${target}: “${ref}” is not one of the extracted values.`);
					});
				});
			}
		}
		return p.concat(sourceRefProblems(obj));
	},
};

export { spec };
