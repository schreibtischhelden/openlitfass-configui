/* openLitfass config: the presets of the core, as the assembled site
   serves them. */

/* the presets shipped with the core, copied into assets/presets/ when the
   site is assembled (scripts/assemble.sh) */
function loadPresets() {
	const get = (path) =>
		fetch(path, { cache: 'no-cache' }).then((r) =>
			r.ok ? r.json() : Promise.reject(new Error(`${path}: ${r.status}`)),
		);
	return get('assets/presets/index.json')
		.then((names) =>
			Promise.all(
				names.map((name) =>
					get(`assets/presets/${encodeURIComponent(name)}.json`).then((p) => Object.assign(p, { name: name })),
				),
			),
		)
		.catch(() => []);
}

export { loadPresets };
