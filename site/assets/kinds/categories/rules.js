/* openLitfass config: categories.json: what the schema alone cannot say
   about a file. No DOM. */
import { messageOf } from '../../messages.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

/* the group of one category against the others */
/** @param {Record<string, any>} category @param {Record<string, any>[]} categories */
function groupCause(category, categories) {
	const { name, group } = category;
	if (!group) return null;
	if (group === name) return { code: 'group-self' };
	const parent = categories.find((other) => other.name === group);
	if (!parent) return { code: 'group-unknown', values: { value: group } };
	return parent.group ? { code: 'group-nested', values: { value: group } } : null;
}

/** @returns {Problem} */
const said = (path, cause) => ({
	path,
	text: messageOf('categories', { path, ...cause }),
	...(cause.code === 'group-self' ? { blocks: true } : {}),
});

/**
 * The fallback is one of the categories, and groups are one level deep.
 *
 * @param {{ fallback: string, categories: Record<string, any>[] }} file
 * @returns {Problem[]}
 */
function categoriesRules({ fallback, categories }) {
	const isKnown = categories.some(({ name }) => name === fallback);
	const groups = categories.flatMap((category, i) => {
		const cause = groupCause(category, categories);
		return cause ? [said(`categories[${i}].group`, cause)] : [];
	});
	if (!fallback || isKnown) return groups;
	return [...groups, said('fallback', { code: 'fallback-unknown', values: { value: fallback } })];
}

/* the names of the categories that have `name` as their group */
function membersOf(categories, name) {
	return categories.filter((other) => other.group === name).map((other) => other.name);
}

export { categoriesRules, membersOf };
