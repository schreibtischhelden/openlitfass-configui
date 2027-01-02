/* openLitfass config: GitLab plugin for assets/repo.js (gitlab.com or a
   server of its own). Lists the instance folder and the folders the
   config UI reads (repo.folders: sources/, inbox/, site/) through
   the repository tree API and reads the files through the API.
   Addresses: <server>/<group>[/<subgroup>…]/<project>[/-/tree/<branch>[/<folder>]] */

import { listFiles, rootName } from './folders.js';

const PER_PAGE = 100;

/* every page of a tree listing; name: what is listed, for the error */
async function allPages(http, address, query, what, name) {
	const all = [];
	for (let page = 1; ; page++) {
		const items = await http.json(`${address}&page=${page}${query}`, what);
		if (!Array.isArray(items)) throw new Error(`GitLab did not list ${name}.`);
		all.push(...items);
		if (items.length < PER_PAGE) return all;
	}
}

export const host = {
	example: '{server}/group/project',

	parse(parts) {
		const dash = parts.indexOf('-');
		const path = dash >= 0 ? parts.slice(0, dash) : parts;
		if (path.length < 2) return null;
		path[path.length - 1] = path[path.length - 1].replace(/\.git$/, '');
		return { project: path.join('/'), rest: dash >= 0 && parts[dash + 1] === 'tree' ? parts.slice(dash + 2) : [] };
	},

	/* branches, then tags, whose names start with the first part */
	async refs(repo, http) {
		const api = `${repo.server}/api/v4/projects/${encodeURIComponent(repo.project)}/repository/`;
		for (const kind of ['branches', 'tags']) {
			const items = await http.json(
				`${api + kind}?per_page=${PER_PAGE}&search=${encodeURIComponent(`^${repo.rest[0]}`)}`,
				`the branches of ${repo.project}`,
			);
			const names = (Array.isArray(items) ? items : []).map((item) => String(item.name));
			if (names.length) return names;
		}
		return [];
	},

	async list(repo, http) {
		const api = `${repo.server}/api/v4/projects/${encodeURIComponent(repo.project)}/repository`;
		const ref = repo.ref ? `&ref=${encodeURIComponent(repo.ref)}` : '';
		const base = repo.dir ? `${repo.dir}/` : '';
		const folder = (rel) => {
			const path = (base + rel).replace(/\/$/, '');
			const query = (path ? `&path=${encodeURIComponent(path)}` : '') + ref;
			return allPages(
				http,
				`${api}/tree?per_page=${PER_PAGE}`,
				query,
				rel || rootName('project', repo),
				path || repo.project,
			);
		};
		const file = (rel) => ({
			path: rel,
			read: () =>
				http.text(
					api +
						'/files/' +
						encodeURIComponent(base + rel) +
						'/raw' +
						(repo.ref ? `?ref=${encodeURIComponent(repo.ref)}` : ''),
					rel,
				),
		});
		return listFiles({ folder: folder, file: file, types: { file: 'blob', folder: 'tree' }, wanted: repo.folders });
	},
};
