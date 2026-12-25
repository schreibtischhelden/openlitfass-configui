/* openLitfass config: the files and folders dropped onto a page. */

/* files and folders dropped onto the page: [{ path, file }] */
async function droppedEntries(dataTransfer) {
	const out = [];
	const walk = (entry, prefix) =>
		new Promise((/** @type {(value?: unknown) => void} */ resolve) => {
			if (entry.isFile) {
				entry.file(
					(file) => {
						out.push({ path: prefix + file.name, file: file });
						resolve();
					},
					() => resolve(),
				);
			} else if (entry.isDirectory) {
				const reader = entry.createReader();
				const all = [];
				const next = () =>
					reader.readEntries(
						(batch) => {
							if (!batch.length) {
								Promise.all(all.map((child) => walk(child, `${prefix + entry.name}/`))).then(resolve);
								return;
							}
							all.push.apply(all, batch);
							next();
						},
						() => resolve(),
					);
				next();
			} else resolve();
		});
	const items = Array.prototype.slice.call(dataTransfer.items || []);
	const entries = items.map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null)).filter(Boolean);
	if (entries.length) {
		await Promise.all(entries.map((entry) => walk(entry, '')));
		return { entries: out, folder: entries.some((e) => e.isDirectory) };
	}
	Array.prototype.forEach.call(dataTransfer.files || [], (file) => out.push({ path: file.name, file: file }));
	return { entries: out, folder: false };
}

export { droppedEntries };
