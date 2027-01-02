/* config/presets.go: the source config the core builds from a preset. */
import { isMap } from '../mapping/jsonutil.js';
import { SourceError } from '../sources/source.js';
import { trimSpace } from '../strings.js';

const STRUCT_KEYS = ['mapping', 'categoryFilter', 'forEach'];
const MAP_KEYS = ['extract', 'categoryMap', 'categoryAttributes', 'params'];

function fillPlaceholders(node, values) {
	if (typeof node === 'string') return Object.keys(values).reduce((s, ph) => s.split(ph).join(values[ph]), node);
	if (Array.isArray(node)) return node.map((x) => fillPlaceholders(x, values));
	if (isMap(node)) {
		const out = {};
		Object.keys(node).forEach((k) => {
			out[k] = fillPlaceholders(node[k], values);
		});
		return out;
	}
	return node;
}

/* the source config the core builds from a preset and the file: the
   file decoded on top of the rendered preset */
function expandPreset(obj, preset) {
	const given = obj.params || {};
	Object.keys(given).forEach((k) => {
		if (!(k in (preset.params || {}))) throw new SourceError(`preset “${preset.name}” has no parameter “${k}”.`);
	});
	const values = {};
	const missing = [];
	Object.keys(preset.params || {}).forEach((k) => {
		const def = preset.params[k];
		const v = trimSpace(String(given[k] || '')) || def.default || '';
		if (v === '' && def.required) missing.push(k);
		values[`{${k}}`] = v;
	});
	if (missing.length)
		throw new SourceError(`preset “${preset.name}”: missing parameter(s) ${missing.sort().join(', ')}.`);
	const base = fillPlaceholders(JSON.parse(JSON.stringify(preset.source || {})), values);
	Object.keys(obj).forEach((k) => {
		const v = obj[k];
		if (STRUCT_KEYS.indexOf(k) >= 0 && isMap(base[k]) && isMap(v)) {
			const merged = Object.assign({}, base[k]);
			Object.keys(v).forEach((f) => {
				merged[f] = isMap(merged[f]) && isMap(v[f]) && k === 'mapping' ? Object.assign({}, merged[f], v[f]) : v[f];
			});
			base[k] = merged;
		} else if (MAP_KEYS.indexOf(k) >= 0 && isMap(base[k]) && isMap(v)) {
			base[k] = Object.assign({}, base[k], v);
		} else {
			base[k] = v;
		}
	});
	return base;
}

export { expandPreset };
