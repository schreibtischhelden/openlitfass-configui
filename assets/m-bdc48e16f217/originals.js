/* openLitfass config: what the loaded files were before they were changed in
   this browser, so that a change can be told from the loaded state and taken
   back. No DOM.

   `state.originals` has an entry only for a file that differs: null for a
   file that was added here, else { path, text } as it was loaded. */

/** @typedef {{ files: Record<string, string>, originals?: Record<string, { path: string, text: string } | null> }} State */

const own = (obj, key) => !!obj && Object.hasOwn(obj, key);

/* call before a file is written: keeps what was there */
function remember(state, path) {
	state.originals ||= {};
	if (own(state.originals, path)) return;
	state.originals[path] = own(state.files, path) ? { path: path, text: state.files[path] } : null;
}

/* call after a file was written: drops the entry if it is as loaded again */
function settle(state, path) {
	const entry = state.originals?.[path];
	if (entry && entry.path === path && entry.text === state.files[path]) delete state.originals[path];
}

/* call before a file is renamed: the loaded state goes with it */
function carry(state, from, to) {
	remember(state, from);
	state.originals[to] = state.originals[from];
	delete state.originals[from];
}

function drop(state, path) {
	if (state.originals) delete state.originals[path];
}

const isChanged = (state, path) => own(state?.originals, path);

/* whether a file can be taken back: it was loaded and differs */
const canDiscard = (state, path) => !!state?.originals?.[path];

/* takes the file back to its loaded state; returns the path it then has, ''
   if there is nothing to take back */
function revert(state, path) {
	const entry = state.originals?.[path];
	if (!entry) return '';
	delete state.files[path];
	state.files[entry.path] = entry.text;
	delete state.originals[path];
	return entry.path;
}

/* what restore() needs to bring the files at these paths back */
function snapshot(state, paths) {
	return paths.map((path) => ({
		path: path,
		text: own(state.files, path) ? state.files[path] : null,
		changed: isChanged(state, path),
		original: state.originals?.[path] ?? null,
	}));
}

function restore(state, saved) {
	saved.forEach(({ path, text, changed, original }) => {
		if (text === null) delete state.files[path];
		else state.files[path] = text;
		drop(state, path);
		if (changed) {
			state.originals ||= {};
			state.originals[path] = original;
		}
	});
}

export { canDiscard, carry, drop, isChanged, remember, restore, revert, settle, snapshot };
