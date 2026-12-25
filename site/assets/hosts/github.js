/* openLitfass config: GitHub plugin for assets/repo.js. Lists the
   repository with one request to the API (git trees) and reads the files
   from raw.githubusercontent.com, which does not count towards the API
   limit of 60 requests per hour without signing in.
   Addresses: https://github.com/<owner>/<repo>[/tree/<branch>[/<folder>]] */

export const host = {
	example: 'https://github.com/owner/repository',

	parse(parts) {
		if (parts.length < 2) return null;
		return {
			project: parts[0] + '/' + parts[1].replace(/\.git$/, ''),
			rest: parts[2] === 'tree' ? parts.slice(3) : [],
		};
	},

	/* branches, then tags, whose names start with the first part */
	async refs(repo, http) {
		const api = 'https://api.github.com/repos/' + repo.project + '/git/matching-refs/';
		for (const kind of ['heads', 'tags']) {
			const refs = await http.json(
				api + kind + '/' + encodeURIComponent(repo.rest[0]),
				'the branches of ' + repo.project,
			);
			const names = (Array.isArray(refs) ? refs : []).map((r) => String(r.ref).replace(/^refs\/(heads|tags)\//, ''));
			if (names.length) return names;
		}
		return [];
	},

	async list(repo, http) {
		const ref = repo.ref || 'HEAD';
		const tree = await http.json(
			'https://api.github.com/repos/' + repo.project + '/git/trees/' + http.encodePath(ref) + '?recursive=1',
			'the repository ' + repo.project + (repo.ref ? ' with the branch ' + repo.ref : ''),
		);
		if (!Array.isArray(tree.tree)) throw new Error('GitHub did not list the repository ' + repo.project + '.');
		if (tree.truncated)
			throw new Error(
				'The repository ' +
					repo.project +
					' is too large to be listed at once. Put the folder of the instance into the address (…/tree/<branch>/<folder>).',
			);
		const prefix = repo.dir ? repo.dir + '/' : '';
		return tree.tree
			.filter((item) => item.type === 'blob' && item.path.indexOf(prefix) === 0)
			.map((item) => ({
				path: item.path.slice(prefix.length),
				read: () =>
					http.text(
						'https://raw.githubusercontent.com/' +
							repo.project +
							'/' +
							http.encodePath(ref) +
							'/' +
							http.encodePath(item.path),
						item.path,
					),
			}));
	},
};
