/* openLitfass config: categories.json: what the form reports about a file.
   No DOM. */

/* one category against the others */
function categoryProblems(c, categories) {
	const p = [];
	if (!c.icon?.length) p.push(`“${c.name}” has no icon.`);
	if (!c.group) return p;
	const group = categories.find((g) => g.name === c.group);
	if (!group) p.push(`“${c.name}”: the group “${c.group}” is not a category.`);
	else if (group.group) p.push(`“${c.name}”: the group “${c.group}” is itself in a group; groups are one level deep.`);
	return p;
}

/**
 * What is wrong with a categories.json, as sentences for the user.
 *
 * @param {{ fallback: string, categories: Record<string, any>[] }} obj
 * @returns {string[]}
 */
function categoriesProblems(obj) {
	const p = [];
	const names = obj.categories.map((c) => c.name);
	if (!obj.categories.length) p.push('Add at least one category.');
	if (!obj.fallback) p.push('The fallback category is required.');
	else if (names.indexOf(obj.fallback) < 0) p.push(`The fallback “${obj.fallback}” is not one of the categories.`);
	obj.categories.forEach((c) => {
		p.push(...categoryProblems(c, obj.categories));
	});
	return p;
}

/* the names of the categories that have `name` as their group */
function membersOf(categories, name) {
	return categories.filter((other) => other.group === name).map((other) => other.name);
}

export { categoriesProblems, membersOf };
