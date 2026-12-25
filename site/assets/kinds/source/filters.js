/* openLitfass config: the source page: the parts of the filters that no
   field descriptor expresses. */
import { fields, getValue, setValue } from '../../formfields.js';
import { getPath, isEmpty, setPath } from '../../objects.js';
import { joinLines, splitLines } from '../../strings.js';
import { categoryAttributes, denyingNone, familyFriendlyNames, filterKeys } from './values.js';

/* "deny events without a category" and the family-friendly categories */
function categorySettings(ctx, obj) {
	if (getValue(ctx.main, 'deny_events_without_a_category').length)
		setPath(obj, 'categoryFilter.deny', denyingNone(getPath(obj, 'categoryFilter.deny')));
	const attributes = categoryAttributes(
		ctx.categoryAttributes,
		splitLines(getValue(ctx.main, 'family-friendly_categories')),
	);
	if (!isEmpty(attributes)) obj.categoryAttributes = attributes;
	return obj;
}

function loadCategorySettings(ctx, obj) {
	const deny = getPath(obj, 'categoryFilter.deny');
	const denyNone = Array.isArray(deny) && deny.indexOf('') >= 0;
	const box = fields(ctx.main, 'deny_events_without_a_category');
	setValue(ctx.main, 'deny_events_without_a_category', denyNone ? box.map((c) => c.value) : []);
	if (denyNone) setValue(ctx.main, 'deny_categories', joinLines(deny.filter((name) => name !== '')));
	ctx.categoryAttributes = obj.categoryAttributes || {};
	setValue(ctx.main, 'family-friendly_categories', joinLines(familyFriendlyNames(obj.categoryAttributes)));
	ctx.showDeprecated(Array.isArray(obj.categories));
}

/* include/exclude rules and the category map, for every source */
function sourceFilters(ctx, obj) {
	return Object.assign(obj, filterKeys(ctx.matches.items(), ctx.categoryMap.items(), ctx.categoryRules.items()));
}

export { categorySettings, loadCategorySettings, sourceFilters };
