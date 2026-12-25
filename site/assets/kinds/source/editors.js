/* openLitfass config: the source page: the list editors of the values
   from the page, the field mapping and the filters. */
import { el } from '../../elements.js';
import { listEditor } from '../../listeditor.js';
import { CATEGORY_MAP, CATEGORY_RULE, EXTRACT, MATCH, RULE } from './mappingfields.js';
import { ruleProblem } from './rules.js';

/* the keys of an entry that have a value, as "key value" */
function details(entry, keys, join) {
	return keys.filter((k) => entry[k] !== undefined).map((k) => join(k, entry[k]));
}

function extractEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'value_name',
		descs: EXTRACT,
		key: 'name',
		empty: 'No values yet. Add one per piece of information: title, date, time, link, …',
		columns: [
			{ label: 'Name', render: (x) => el('code', { text: x.name }) },
			{ label: 'Selector', render: (x) => x.selector || '(container)' },
			{
				label: 'Details',
				render: (x) =>
					details(x, ['attr', 'html', 'all', 'skip', 'regex'], (k, v) => (v === true ? k : `${k} ${v}`)).join(', '),
			},
		],
		check: (x) => (/^[\w.-]+$/.test(x.name) ? '' : 'Use letters, digits, “_”, “-” and “.” for the name.'),
	});
}

function ruleEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'target_field',
		descs: RULE,
		key: 'target',
		empty: 'No rules yet. An event needs at least a title and a date (start, date or dateRange).',
		columns: [
			{ label: 'Field', render: (r) => el('code', { text: r.target }) },
			{
				label: 'Rule',
				render: (r) =>
					details(r, ['path', 'template', 'regex', 'format', 'default', 'equals'], (k, v) => `${k}: ${v}`).join(' · '),
			},
		],
		check: ruleProblem,
	});
}

function categoryMapEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'source_category',
		descs: CATEGORY_MAP,
		key: 'from',
		empty: 'No translations. Unmapped categories are kept as they are.',
		columns: [
			{ label: 'Source', render: (m) => m.from },
			{ label: 'Instance', render: (m) => m.to || '' },
		],
		check: (m) => (m.to ? '' : 'Give the instance’s category.'),
	});
}

function categoryRuleEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'match_pattern',
		descs: CATEGORY_RULE,
		key: null,
		label: (r) => `${r.field} ${r.regex} → ${r.category}`,
		empty: 'No rules: categories come from the source and the category map.',
		columns: [
			{ label: 'Field', render: (r) => r.field },
			{ label: 'Regex', render: (r) => el('code', { text: r.regex || '' }) },
			{ label: 'Category', render: (r) => r.category || '' },
		],
		check: (r) => (r.category?.trim() ? '' : 'Give the category the rule sets.'),
	});
}

function matchEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'pattern',
		descs: MATCH,
		key: null,
		label: (m) => `${m.kind} ${m.field} ${m.regex}`,
		empty: 'No rules: every event is kept.',
		columns: [
			{ label: 'Rule', render: (m) => m.kind },
			{ label: 'Field', render: (m) => m.field },
			{ label: 'Regex', render: (m) => el('code', { text: m.regex || '' }) },
		],
	});
}

/* sets up the list editors of the page on its context */
function listEditors(ctx) {
	ctx.extract = extractEditor(ctx);
	ctx.rules = ruleEditor(ctx);
	ctx.categoryMap = categoryMapEditor(ctx);
	ctx.categoryRules = categoryRuleEditor(ctx);
	ctx.matches = matchEditor(ctx);
}

export { listEditors };
