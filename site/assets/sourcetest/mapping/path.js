/* mapping/path.go: values of an item by their dot path. */
import { formatV } from '../fmt.js';
import { parseGoFloat } from '../strconv.js';
import { trimSpace } from '../strings.js';
import { isMap, JSONNumber } from './jsonutil.js';

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function getPath(node, path) {
	if (path === '') return node === null || node === undefined ? undefined : node;
	let cur = node;
	const parts = path.split('.');
	for (let k = 0; k < parts.length; k++) {
		const p = parts[k];
		if (isMap(cur)) {
			if (!Object.hasOwn(cur, p)) return undefined;
			cur = cur[p];
		} else if (Array.isArray(cur)) {
			if (!/^[+-]?\d+$/.test(p)) return undefined;
			const idx = Number(p);
			if (idx < 0 || idx >= cur.length) return undefined;
			cur = cur[idx];
		} else {
			return undefined;
		}
	}
	return cur === null ? undefined : cur;
}

function getString(node, path) {
	const v = getPath(node, path);
	return v === undefined ? '' : formatV(v);
}

function getFloat(node, path) {
	const v = getPath(node, path);
	if (typeof v === 'number') return v;
	if (v instanceof JSONNumber) return Number(v.text);
	if (typeof v === 'string') return parseGoFloat(trimSpace(v).replace(',', '.'));
	return 0;
}

function getBool(node, path) {
	const v = getPath(node, path);
	if (typeof v === 'boolean') return v;
	if (typeof v === 'number') return v !== 0;
	if (v instanceof JSONNumber) {
		const f = Number(v.text); // Go: Float64() fails beyond the float64 range
		return Number.isFinite(f) && f !== 0;
	}
	if (typeof v === 'string') return ['1', 't', 'T', 'TRUE', 'true', 'True'].indexOf(trimSpace(v)) >= 0;
	return false;
}

export { getBool, getFloat, getPath, getString };
