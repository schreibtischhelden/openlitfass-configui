/* openLitfass config: sources/<name>.json: the lists of the form and the
   maps and lists of the file they stand for. No DOM. */
import { isEmpty, ordered } from '../../objects.js';
import { BOOL_TARGETS, EXTRACT_ORDER, RULE_ORDER, TARGETS } from './mappingfields.js';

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

/* the deny list with the empty name, which stands for "no category" */
function denyingNone(deny) {
	const list = deny || [];
	return list.indexOf('') < 0 ? [''].concat(list) : list;
}

/* extract: the values of the form by name; a rule with a selector only is
   written as its text */
function extractMap(items) {
	const extract = {};
	items.forEach((x) => {
		const rule = ordered(Object.assign({}, x), EXTRACT_ORDER);
		delete rule.name;
		const keys = Object.keys(rule);
		extract[x.name] = keys.length === 1 && keys[0] === 'selector' ? rule.selector : rule;
	});
	return extract;
}

function extractItems(extract) {
	return Object.keys(extract || {}).map((name) => {
		const rule = extract[name];
		return Object.assign({ name: name }, typeof rule === 'string' ? { selector: rule } : rule);
	});
}

/* mapping: the rules of the form by target, with the price; undefined
   without a rule */
function mappingOf(rules, price) {
	const mapping = {};
	rules.forEach((r) => {
		const rule = ordered(Object.assign({}, r), BOOL_TARGETS.indexOf(r.target) >= 0 ? ['path', 'equals'] : RULE_ORDER);
		delete rule.target;
		mapping[r.target] = rule;
	});
	if (!isEmpty(price)) mapping.price = price;
	return isEmpty(mapping) ? undefined : ordered(mapping, TARGETS);
}

/* the rules of a mapping; the price has a form of its own */
function ruleItems(mapping) {
	return Object.keys(mapping || {})
		.filter((t) => t !== 'price')
		.map((t) => Object.assign({ target: t }, mapping[t]));
}

function categoryMapItems(map) {
	return Object.keys(map || {}).map((from) => ({ from: from, to: map[from] }));
}

/* include and exclude are one list in the form */
function matchItems(obj) {
	return (obj.include || [])
		.map((m) => Object.assign({ kind: 'include' }, m))
		.concat((obj.exclude || []).map((m) => Object.assign({ kind: 'exclude' }, m)));
}

/**
 * The keys of the file that the lists of the filters give: include,
 * exclude, categoryMap and categoryRules, each only if it has entries.
 *
 * @param {Record<string, any>[]} matches
 * @param {Record<string, any>[]} categoryMap
 * @param {Record<string, any>[]} categoryRules
 * @returns {Record<string, any>}
 */
function filterKeys(matches, categoryMap, categoryRules) {
	const out = {};
	const rulesOf = (kind) =>
		matches
			.filter((m) => (m.kind === 'exclude') === (kind === 'exclude'))
			.map((m) => ({ field: m.field, regex: m.regex }));
	if (rulesOf('include').length) out.include = rulesOf('include');
	if (rulesOf('exclude').length) out.exclude = rulesOf('exclude');
	const map = {};
	categoryMap.forEach((m) => {
		map[m.from] = m.to;
	});
	if (!isEmpty(map)) out.categoryMap = map;
	const rules = categoryRules.map((r) => ({ field: r.field, regex: r.regex, category: r.category }));
	if (rules.length) out.categoryRules = rules;
	return out;
}

/* the parameters of a preset that have a value */
function presetParams(texts) {
	const params = {};
	Object.keys(texts).forEach((key) => {
		const value = String(texts[key] || '').trim();
		if (value) params[key] = value;
	});
	return params;
}

/* the keys of a loaded forEach that the form has no field for */
function unknownForEach(forEach) {
	const out = {};
	Object.keys(forEach)
		.filter((key) => ['var', 'param', 'batch'].indexOf(key) < 0)
		.forEach((key) => {
			out[key] = forEach[key];
		});
	return out;
}

export {
	categoryAttributes,
	categoryMapItems,
	denyingNone,
	extractItems,
	extractMap,
	familyFriendlyNames,
	filterKeys,
	mappingOf,
	matchItems,
	presetParams,
	ruleItems,
	unknownForEach,
};
