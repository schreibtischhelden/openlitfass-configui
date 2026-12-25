/* openLitfass config: sources/<name>.json: the presets of the core and the
   widget for a preset and its parameters. */
import { loadPresets } from '../../corepresets.js';
import { el } from '../../elements.js';
import { idOf, requiredMark } from '../../form/frame.js';
import { isBlank } from '../../schema/values.js';
import { t } from '../../texts/t.js';

/**
 * The presets by name. `loaded` is false until they have been asked for.
 *
 * @type {{ byName: Record<string, any>, loaded: boolean }}
 */
export const presets = { byName: {}, loaded: false };

/** @param {any[]} list */
export function setPresets(list) {
	presets.byName = Object.fromEntries(list.map((preset) => [preset.name, preset]));
	presets.loaded = true;
}

export async function preparePresets() {
	if (!Object.keys(presets.byName).length) setPresets(await loadPresets());
}

/**
 * The type a source has by its preset. Of a preset this config UI does not
 * know, html stands in: it has every part of the form a preset can have.
 *
 * @param {{ preset?: string }} values
 * @returns {Record<string, any>}
 */
export const givenByPreset = ({ preset }) => (preset ? { type: presets.byName[preset]?.source?.type ?? 'html' } : {});

/* label, hint and input of a parameter; the texts come with the preset */
function paramField(path, key, def, value, onInput) {
	const id = idOf(`${path}.${key}`);
	const input = /** @type {HTMLInputElement} */ (
		el('input', { type: 'text', id, name: `${path}.${key}`, autocomplete: 'off', spellcheck: 'false' })
	);
	input.value = value;
	input.addEventListener('input', () => onInput(input.value));
	const hint = [
		def.description,
		def.default && t('form.default', { value: def.default }),
		def.example && t('form.example', { example: def.example }),
	]
		.filter(Boolean)
		.join(' ');
	const label = el('label', { for: id, class: 'cfg-label' }, [def.label || key, ...requiredMark(def)]);
	if (!hint) return { input, element: el('div', { class: 'cfg-field' }, [label, input]) };
	input.setAttribute('aria-describedby', `${id}-hint`);
	const note = el('p', { class: 'cfg-hint', id: `${id}-hint`, text: hint });
	return { input, element: el('div', { class: 'cfg-field' }, [label, note, input]) };
}

const textsOf = (rows) => new Map((rows || []).map(({ key, value }) => [key, String(value ?? '')]));

/** @type {import('../../form/form.js').WidgetFactory} */
export function presetWidget({ preset: field, params: paramsField }) {
	const option = (value, text) => el('option', { value, text });
	const select = /** @type {HTMLSelectElement} */ (
		el('select', { id: `${idOf(field.path)}-name`, name: field.path, 'aria-label': t('source.preset.label') }, [
			option('', t('source.preset.none')),
			...Object.values(presets.byName).map(({ name, label }) => option(name, label || name)),
		])
	);
	const box = el('div', { class: 'cfg-fields' });
	// filled by the page, which knows the file (kinds/source/page.js)
	const kept = el('p', { class: 'cfg-hint', 'data-cfg-preset-kept': '', hidden: '' });
	/** @type {Map<string, HTMLInputElement>} */
	const inputs = new Map();
	let given = /** @type {Record<string, any>} */ ({});
	let texts = new Map();
	let changed = false;

	const chosen = () => presets.byName[select.value];
	function render() {
		inputs.clear();
		box.textContent = '';
		if (!select.value) return;
		const about = chosen()?.description ?? t('source.preset.unknown', { name: select.value });
		box.append(el('p', { class: 'cfg-hint', text: about }));
		const known = chosen()?.params || {};
		for (const key of new Set([...Object.keys(known), ...texts.keys()])) {
			const { input, element } = paramField(paramsField.path, key, known[key] || {}, texts.get(key) ?? '', (text) => {
				texts.set(key, text);
				changed = true;
			});
			inputs.set(key, input);
			box.append(element);
		}
	}
	select.addEventListener('change', () => {
		changed = true;
		// another preset takes the values of the parameters it has as well
		const known = chosen()?.params;
		if (known) texts = new Map([...texts].filter(([key]) => Object.hasOwn(known, key)));
		render();
	});
	const rows = () =>
		[...texts]
			.map(([key, text]) => ({ key, value: text.trim(), from: given.params?.find((row) => row.key === key)?.from }))
			.filter(({ value }) => !isBlank(value));

	return {
		element: el('div', {}, [select, box, kept]),
		get: () => (changed ? { preset: select.value || undefined, params: rows() } : given),
		set(values) {
			given = values;
			changed = false;
			texts = textsOf(values.params);
			const name = values.preset ?? '';
			if (![...select.options].some(({ value }) => value === name)) select.append(option(name, name));
			select.value = name;
			render();
		},
		show(items) {
			for (const [key, input] of inputs)
				input.setAttribute('aria-invalid', String(items.some(({ rest }) => rest === `${paramsField.path}.${key}`)));
		},
		find: (rest) => inputs.get(rest.slice(paramsField.path.length + 1)) ?? select,
	};
}
