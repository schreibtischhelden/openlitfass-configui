/* openLitfass config: plain JSON objects: a value by its dot path, what
   counts as empty, the order of the keys. No DOM. */

function getPath(obj, path) {
	return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), obj);
}

function setPath(obj, path, value) {
	const keys = path.split('.');
	let target = obj;
	keys.slice(0, -1).forEach((key) => {
		if (typeof target[key] !== 'object' || target[key] === null) target[key] = {};
		target = target[key];
	});
	target[keys[keys.length - 1]] = value;
}

function isEmpty(value) {
	return (
		value === undefined ||
		value === null ||
		value === '' ||
		(Array.isArray(value) && !value.length) ||
		(typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length)
	);
}

function ordered(obj, order) {
	const out = {};
	order.forEach((key) => {
		if (key in obj) out[key] = obj[key];
	});
	Object.keys(obj).forEach((key) => {
		if (!(key in out)) out[key] = obj[key];
	});
	return out;
}

export { getPath, isEmpty, ordered, setPath };
