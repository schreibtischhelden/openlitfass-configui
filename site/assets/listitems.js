/* openLitfass config: the entries of a list editor. No DOM. */

/* takes the keys of `previous` over that the form does not know, so that
   they are kept when an entry of an imported file is edited */
function keepUnknownKeys(item, previous, known) {
	Object.keys(previous).forEach((key) => {
		if (known.indexOf(key) < 0) item[key] = previous[key];
	});
	return item;
}

/* the index of another entry with the same value of `key`, -1 for none;
   `editing` is the index of the entry `item` replaces */
function clash(items, item, key, editing) {
	return key ? items.findIndex((other, i) => i !== editing && other[key] === item[key]) : -1;
}

/* moves an entry; returns where the entry being edited is afterwards */
function move(items, from, to, editing) {
	items.splice(to, 0, items.splice(from, 1)[0]);
	if (editing === from) return to;
	if (editing === to) return from;
	return editing;
}

/* the entries of a loaded list that are objects */
function objectsOf(list) {
	return (Array.isArray(list) ? list : []).filter((item) => item && typeof item === 'object');
}

export { clash, keepUnknownKeys, move, objectsOf };
