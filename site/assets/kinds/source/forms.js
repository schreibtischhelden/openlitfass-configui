/* openLitfass config: sources/<name>.json: the groups of fields of this
   kind of file, for assets/kinds/forms.js. No DOM. */
/** @import { Field } from '../../descriptors.js' */
import {
	DEPRECATED,
	PRESET_FIELDS,
	SOURCE_BY_TYPE,
	SOURCE_COMMON,
	SOURCE_FILTERS,
	SOURCE_HOURS,
} from './fields.js';
import {
	BOOL_TARGETS,
	CATEGORY_MAP,
	CATEGORY_RULE,
	EXTRACT,
	FORMAT_TARGETS,
	MATCH,
	PRICE,
	RULE,
	TARGETS,
} from './mappingfields.js';
import { COLLECT, SOURCE_FOREACH, SOURCE_LIMITS, STEP } from './requestfields.js';

/* the rule fields that apply to a target; the listEditor's check rejects
   the others */
function ruleKeys(target) {
	if (BOOL_TARGETS.indexOf(target) >= 0) return ['target', 'path', 'equals'];
	const keys = ['target', 'path', 'template', 'regex', 'default'];
	return FORMAT_TARGETS.indexOf(target) >= 0 ? keys.concat('format') : keys;
}
const ruleGroups = TARGETS.filter((target) => target !== 'price').map((target) => ({
	page: 'source',
	prefix: `mapping.${target}.`,
	descs: RULE.filter((d) => ruleKeys(target).indexOf(d.key) >= 0),
	mapKeys: ['target'],
}));
const forms = [
	{
		page: 'source',
		descs: /** @type {Field[]} */ (PRESET_FIELDS).concat(
			SOURCE_COMMON,
			SOURCE_BY_TYPE.wcs,
			SOURCE_BY_TYPE.ical,
			SOURCE_BY_TYPE.json,
			SOURCE_BY_TYPE.html,
			SOURCE_HOURS,
			SOURCE_FILTERS,
			SOURCE_FOREACH,
			SOURCE_LIMITS,
			DEPRECATED,
		),
	},
	{ page: 'source', prefix: 'steps.*.', descs: STEP },
	{ page: 'source', prefix: 'steps.*.collect.*.', descs: COLLECT, mapKeys: ['name'] },
	{ page: 'source', prefix: 'extract.*.', descs: EXTRACT, mapKeys: ['name'] },
	...ruleGroups,
	{ page: 'source', prefix: 'mapping.price.', descs: PRICE },
	{ page: 'source', prefix: 'categoryMap', descs: CATEGORY_MAP, rename: { from: '', to: '' } },
	{ page: 'source', prefix: 'categoryRules.*.', descs: CATEGORY_RULE },
	{ page: 'source', prefix: 'include.*.', descs: MATCH, mapKeys: ['kind'] },
	{ page: 'source', prefix: 'exclude.*.', descs: MATCH, mapKeys: ['kind'] },
];

export { forms };
