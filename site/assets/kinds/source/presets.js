/* openLitfass config: the source page: the presets of the core and the
   form of the chosen preset's parameters. */
import { loadPresets } from '../../corepresets.js';
import { el } from '../../elements.js';
import { field } from '../../formfields.js';
import { presetName } from './sections.js';

/* the option of a preset in the select; added if the select lacks it */
function presetOption(ctx, name, label) {
	const select = field(ctx.main, 'preset');
	let option = Array.prototype.find.call(select.options, (o) => o.value === name);
	if (!option) {
		option = el('option', { value: name });
		select.appendChild(option);
	}
	option.textContent = label;
}

/* label, input and hint of one parameter */
function paramField(ctx, key, def) {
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
	const nodes = [el('label', { for: id, text: (def.label || key) + (def.required ? '*' : '') }), input];
	const hint = [def.description, def.default ? `Default: ${def.default}.` : ''].filter(Boolean).join(' ');
	if (hint) {
		const small = el('small', { class: 'cfg-hint', id: `${id}-hint`, text: hint });
		input.setAttribute('aria-describedby', small.id);
		nodes.push(small);
	}
	return nodes;
}

/* what the page shows for a preset this config UI does not know (yet) */
function unknownPreset(ctx, name) {
	return el('p', {
		class: 'cfg-hint',
		text: ctx.presetsLoaded
			? `This version of the config UI doesn’t know the preset “${name}”. Its parameters are kept as they are.`
			: 'Loading the presets…',
	});
}

function renderPresetParams(ctx) {
	const box = ctx.main.querySelector('[data-cfg-preset-params]');
	if (!box) return;
	box.textContent = '';
	const name = presetName(ctx);
	if (!name) return;
	const preset = ctx.presets[name];
	if (!preset) {
		box.appendChild(unknownPreset(ctx, name));
		return;
	}
	box.appendChild(el('p', { class: 'cfg-hint', text: preset.description }));
	const form = el('form', { class: 'cfg-preset-form', onsubmit: (event) => event.preventDefault() });
	Object.keys(preset.params || {}).forEach((key) => {
		form.append(...paramField(ctx, key, preset.params[key]));
	});
	box.appendChild(form);
	if (!ctx.presetKept.length) return;
	box.appendChild(
		el('p', {
			class: 'cfg-hint',
			text: `Kept from the loaded file as overrides of the preset: ${ctx.presetKept.join(', ')}.`,
		}),
	);
}

/* loads the presets and keeps the parameter form in step with the select */
function setUpPresets(ctx) {
	ctx.presets = {};
	ctx.presetsLoaded = false;
	ctx.presetParams = {};
	ctx.presetKept = [];
	field(ctx.main, 'preset').addEventListener('change', () => {
		renderPresetParams(ctx);
		ctx.syncSections();
	});
	loadPresets().then((list) => {
		list.forEach((p) => {
			ctx.presets[p.name] = p;
			presetOption(ctx, p.name, p.label || p.name);
		});
		ctx.presetsLoaded = true;
		renderPresetParams(ctx);
		ctx.refresh();
	});
}

export { presetOption, renderPresetParams, setUpPresets };
