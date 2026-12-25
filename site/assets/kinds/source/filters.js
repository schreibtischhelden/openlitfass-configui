/* openLitfass config: the source page: the parts of the filters that no
   field descriptor expresses. */
import { fields, getValue, setValue } from '../../formfields.js';
import { getPath, isEmpty, setPath } from '../../objects.js';
import { joinLines, splitLines } from '../../strings.js';

/* source categories that categoryAttributes marks as family-friendly */
function familyFriendlyNames(attributes) {
	return Object.keys(attributes || {}).filter((name) => attributes[name]?.familyFriendly);
}

/* categoryAttributes with familyFriendly set for exactly the given names;
   other entries of the loaded file are kept */
function categoryAttributes(loaded, names) {
	const out = {};
	Object.keys(loaded).forEach((name) => {
		const attrs = Object.assign({}, loaded[name]);
		if (attrs.familyFriendly && names.indexOf(name) < 0) {
			delete attrs.familyFriendly;
			if (!Object.keys(attrs).length) return;
		}
		out[name] = attrs;
	});
	names.forEach((name) => {
		out[name] = Object.assign({}, out[name], { familyFriendly: true });
	});
	return out;
}

/* the parts of the source filters that no field descriptor expresses */
function categorySettings(ctx, obj) {
	if (getValue(ctx.main, 'deny_events_without_a_category').length) {
		const deny = getPath(obj, 'categoryFilter.deny') || [];
		setPath(obj, 'categoryFilter.deny', deny.indexOf('') < 0 ? [''].concat(deny) : deny);
	}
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
	const include = [];
	const exclude = [];
	ctx.matches
		.items()
		.forEach((m) => (m.kind === 'exclude' ? exclude : include).push({ field: m.field, regex: m.regex }));
	if (include.length) obj.include = include;
	if (exclude.length) obj.exclude = exclude;
	const map = {};
	ctx.categoryMap.items().forEach((m) => {
		map[m.from] = m.to;
	});
	if (!isEmpty(map)) obj.categoryMap = map;
	const rules = ctx.categoryRules.items().map((r) => ({ field: r.field, regex: r.regex, category: r.category }));
	if (rules.length) obj.categoryRules = rules;
	return obj;
}

export { categorySettings, loadCategorySettings, sourceFilters };
