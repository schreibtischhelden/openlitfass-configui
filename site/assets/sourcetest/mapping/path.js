/* mapping/path.go: values of an item by their dot path. */
import { formatV } from '../fmt.js';
import { parseGoFloat } from '../strconv.js';
import { trimSpace } from '../strings.js';
import { isMap, JSONNumber } from './jsonutil.js';

/* one step of a path: a key of an object or an index of an array */
function child(node, part) {
	if (isMap(node)) return Object.hasOwn(node, part) ? node[part] : undefined;
	if (!Array.isArray(node) || !/^[+-]?\d+$/.test(part)) return undefined;
	const idx = Number(part);
	return idx >= 0 && idx < node.length ? node[idx] : undefined;
}

function getPath(node, path) {
	let cur = node;
	if (path !== '') for (const part of path.split('.')) cur = child(cur, part);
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
