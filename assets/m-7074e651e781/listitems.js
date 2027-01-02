/* openLitfass config: the entries of a list. No DOM. */

/* moves an entry; returns where the entry being edited is afterwards */
function move(items, from, to, editing) {
	items.splice(to, 0, items.splice(from, 1)[0]);
	if (editing === from) return to;
	if (editing === to) return from;
	return editing;
}

export { move };
