/* openLitfass config: categories.json: what the schema alone cannot say
   about a file. No DOM. */

/** @typedef {import('../../form/checks.js').Problem} Problem */

/* the group of one category against the others */
function groupProblem(category, categories) {
	const { name, group } = category;
	if (!group) return null;
	if (group === name) return { text: 'Choose another category as “Group”, or leave it empty.', blocks: true };
	const parent = categories.find((other) => other.name === group);
	if (!parent) return { text: `Choose a category from the list as “Group”: “${group}” is none of them.` };
	return parent.group
		? { text: `Choose another “Group”: “${group}” is in a group itself, and groups are one level deep.` }
		: null;
}

/**
 * The fallback is one of the categories, and groups are one level deep.
 *
 * @param {{ fallback: string, categories: Record<string, any>[] }} file
 * @returns {Problem[]}
 */
function categoriesRules({ fallback, categories }) {
	const isKnown = categories.some(({ name }) => name === fallback);
	const groups = categories.flatMap((category, i) => {
		const problem = groupProblem(category, categories);
		return problem ? [{ path: `categories[${i}].group`, ...problem }] : [];
	});
	if (!fallback || isKnown) return groups;
	const text = `Choose one of the categories as “Fallback category”: “${fallback}” is none of them.`;
	return [...groups, { path: 'fallback', text }];
}

/* the names of the categories that have `name` as their group */
function membersOf(categories, name) {
	return categories.filter((other) => other.group === name).map((other) => other.name);
}

export { categoriesRules, membersOf };
