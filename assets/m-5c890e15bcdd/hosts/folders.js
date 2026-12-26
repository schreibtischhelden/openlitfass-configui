/* openLitfass config: what the plugins of assets/repo.js share when a host
   lists one folder per request. */

/* "the repository owner/name with the branch main and the folder x", for
   the message if the root of the instance is not found */
function rootName(kind, repo) {
	return (
		`the ${kind} ${repo.project}` +
		(repo.ref ? ` with the branch ${repo.ref}` : '') +
		(repo.dir ? ` and the folder ${repo.dir}` : '')
	);
}

/* the folder at path ("site/css") below the root, whatever its case on the
   host; null if a part of it is missing. listed: { dir: items }, which the
   levels are added to. */
async function findFolder(listed, folder, path, type) {
	let dir = '';
	// each folder only if its parent has it, one request per level
	for (const name of path.split('/')) {
		const hit = listed[dir].find((item) => item.type === type && item.name.toLowerCase() === name);
		if (!hit) return null;
		dir = (dir ? `${dir}/` : '') + hit.name;
		if (!listed[dir]) listed[dir] = await folder(dir);
	}
	return dir;
}

/* the files of the root and of the wanted folders. folder(dir): the items
   of a folder, [{ type, name }]; types: what the host calls a file and a
   folder; file(path): the entry of a file. */
async function listFiles({ folder, file, types, wanted }) {
	const listed = { '': await folder('') };
	const filesOf = (dir) =>
		listed[dir].filter((item) => item.type === types.file).map((item) => file(dir ? `${dir}/${item.name}` : item.name));
	const out = filesOf('');
	for (const path of wanted || ['sources', 'inbox']) {
		const dir = await findFolder(listed, folder, path, types.folder);
		if (dir) out.push(...filesOf(dir));
	}
	return out;
}

export { listFiles, rootName };
