/* openLitfass config: plain JSON objects: a value by its dot path, what
   counts as empty. No DOM. */

function getPath(obj, path) {
	return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), obj);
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

export { getPath, isEmpty };
