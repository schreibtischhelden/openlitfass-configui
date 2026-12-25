/* openLitfass config: sources/<name>.json: the fields of a source with
   several requests, by JSON key. No DOM. */
/** @import { Field } from '../../descriptors.js' */

/* several requests: preparatory steps and a repeated main request (core:
   config.Step, config.ForEach, sources/steps.go) */
const STEP = [
	{
		name: 'step_type',
		key: 'type',
		hint: 'How the step’s response is read: an HTML page with CSS selectors, or JSON with dot paths.',
	},
	{
		name: 'step_url',
		key: 'url',
		placeholder: 'https://example.org/list?from={today}&to={until}',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'The page to read. {today} and {until} are the window of “Days ahead” (default 30 days); {name} is the first value of a variable of an earlier step.',
	},
];
const COLLECT = [
	{
		name: 'variable_name',
		key: 'name',
		placeholder: 'ids',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'Used as {name} in later URLs and in “Repeat for”: letters, digits and “_”. “months” is built in.',
	},
	{
		name: 'variable_selector',
		key: 'selector',
		placeholder: '[data-idents]',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'HTML steps: CSS selector, matched against the whole page. Every match is collected.',
	},
	{
		name: 'variable_attribute',
		key: 'attr',
		placeholder: 'data-idents',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'HTML steps: an attribute instead of the text; relative href and src values are resolved.',
	},
	{
		name: 'variable_path',
		key: 'path',
		placeholder: 'data.*.id',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'JSON steps: dot path; “*” stands for every element of an array.',
	},
	{
		name: 'variable_regex',
		key: 'regex',
		type: 'raw',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'Narrows each value (Go syntax); a value without a match is dropped.',
	},
	{
		name: 'variable_split',
		key: 'split',
		type: 'raw',
		placeholder: ',',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'Splits each value further, e.g. “,” for “a,b,c”.',
	},
];
const STEP_ORDER = ['type', 'url', 'collect'];
const COLLECT_ORDER = ['selector', 'attr', 'path', 'regex', 'split'];
/** @type {Field[]} */
const SOURCE_FOREACH = [
	{
		name: 'repeat_for',
		key: 'forEach.var',
		placeholder: 'ids',
		datalist: 'cfg-step-variables',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'A variable collected by a step, or “months”: the months of the “Days ahead” window. Empty: one main request.',
	},
	{
		name: 'query_parameter',
		key: 'forEach.param',
		placeholder: 'object[]',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'Adds the values to the URL as this query parameter. Empty: the URL needs {item} (for months: {item} or {year}, {month}, {month2}).',
	},
	{
		name: 'batch_size',
		key: 'forEach.batch',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '1',
		hint: 'Values per request when a query parameter is set. Default: 1.',
	},
];
/** @type {Field[]} */
const SOURCE_LIMITS = [
	{
		name: 'maximum_requests',
		key: 'maxRequests',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '20',
		hint: 'Cap on the main requests of one run; further values are skipped. Default: 20.',
	},
	{
		name: 'seconds_between_requests',
		key: 'requestDelaySeconds',
		type: 'int',
		attrs: { min: '0' },
		placeholder: '0',
		hint: 'Minimum time between the starts of two requests, e.g. for a Crawl-delay. With it, “Timeout seconds” limits each request.',
	},
];

export { COLLECT, COLLECT_ORDER, SOURCE_FOREACH, SOURCE_LIMITS, STEP, STEP_ORDER };
