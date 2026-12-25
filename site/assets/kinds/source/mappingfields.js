/* openLitfass config: sources/<name>.json: the fields of the values read
   from a page, the field mapping, the category map and rules and the
   include and exclude rules, by JSON key. No DOM. */

const EXTRACT = [
	{ name: 'value_name', key: 'name', placeholder: 'title', hint: 'The name used as path in the field mapping.' },
	{
		name: 'selector',
		key: 'selector',
		placeholder: 'h2 a',
		hint: 'Relative to the event container; empty = the container itself. Supported: tag, .class, #id, [attr], [attr=value], :first-of-type, :nth-of-type(n), “a b”, “a > b”.',
	},
	{
		name: 'attribute',
		key: 'attr',
		placeholder: 'href',
		hint: 'An attribute instead of the text; relative URLs are resolved.',
	},
	{
		name: 'extract_options',
		type: 'flags',
		flags: { 'inner HTML': 'html', 'all matches': 'all' },
		hint: 'Inner HTML keeps the paragraphs of a description; all matches joins every match instead of the first.',
	},
	{ name: 'skip', key: 'skip', type: 'int', attrs: { min: '0' }, hint: 'With all matches: skip the first N.' },
	{
		name: 'regex',
		key: 'regex',
		placeholder: '(\\d{1,2}:\\d{2})',
		hint: 'Go syntax. The group “value”, otherwise all groups joined, otherwise the whole match.',
	},
];
const EXTRACT_ORDER = ['selector', 'attr', 'html', 'all', 'skip', 'regex'];
const TARGETS = [
	'sourceId',
	'title',
	'description',
	'category',
	'organizer',
	'url',
	'image',
	'locationName',
	'locationAddress',
	'locationLat',
	'locationLng',
	'placeRef',
	'start',
	'end',
	'date',
	'startTime',
	'endTime',
	'dateRange',
	'endDate',
	'hours',
	'price',
	'ticketRequired',
	'registrationRequired',
	'familyFriendly',
	'cancelled',
	'postponed',
	'soldOut',
];
const FORMAT_TARGETS = ['start', 'end', 'endDate'];
const BOOL_TARGETS = ['ticketRequired', 'registrationRequired', 'familyFriendly', 'cancelled', 'postponed', 'soldOut'];
const RULE = [
	{ name: 'target_field', key: 'target' },
	{
		name: 'path',
		key: 'path',
		placeholder: 'location.title',
		hint: 'JSON: dot path into one item (tags.0 = first tag). RSS: tag name in lower case (content:encoded → encoded), attributes as tag@attribute (enclosure@url). HTML: a value name from above, or section.',
	},
	{
		name: 'template',
		key: 'template',
		placeholder: '{street}, {zip} {city}',
		hint: 'Instead of a path: combine several values; {a|b} takes the first non-empty one.',
	},
	{ name: 'regex', key: 'regex', hint: 'Extract part of the value (Go syntax).' },
	{
		name: 'format',
		key: 'format',
		placeholder: '2 Jan 2006 15:04|2 Jan 2006',
		hint: 'start, end and endDate only: Go time layout or RFC3339, RFC1123Z, RFC1123; several separated by |. endDate also reads ISO and German dates without one.',
	},
	{ name: 'default', key: 'default', hint: 'Used when path or template yields nothing.' },
	{
		name: 'equals',
		key: 'equals',
		placeholder: 'cancelled|canceled',
		hint: 'Attributes (ticketRequired, registrationRequired, familyFriendly, cancelled, postponed, soldOut) only: texts that count as true, e.g. ausverkauft.',
	},
];
const RULE_ORDER = ['path', 'regex', 'format', 'default', 'template'];
const PRICE = [
	{
		name: 'amount_path',
		key: 'amountPath',
		placeholder: 'price.amount',
		hint: 'Path to the amount in euros, also as text; 0 or missing = free.',
	},
	{ name: 'free_path', key: 'freePath', hint: 'Path to an explicit Boolean “free”; takes precedence.' },
	{
		name: 'price_unknown',
		key: 'unknownIfMissing',
		type: 'bool',
		hint: 'A missing price (amount, or advance and door) means “price unknown” instead of free.',
	},
	{
		name: 'amount_regex',
		key: 'amountRegex',
		placeholder: '(?i)eintritt\\W{0,3}(frei)|(\\d+(?:,\\d+)?)\\s*€',
		hint: 'Extract the amount from free text at the amount path; “frei” counts as free.',
	},
	{
		name: 'advance_path',
		key: 'advancePath',
		placeholder: 'vvk',
		hint: 'Path to the advance-sale price (Vorverkauf, shown as VVK). Use advance and door instead of the amount when the source says which price it gives.',
	},
	{
		name: 'advance_regex',
		key: 'advanceRegex',
		placeholder: '(\\d+(?:[.,]\\d+)?)',
		hint: 'Extract the advance price from text at the advance path.',
	},
	{
		name: 'door_path',
		key: 'doorPath',
		placeholder: 'ak',
		hint: 'Path to the box-office price (Abendkasse, shown as AK). A price of 0 next to an advance price above 0 means “not given”.',
	},
	{
		name: 'door_regex',
		key: 'doorRegex',
		placeholder: '(\\d+(?:[.,]\\d+)?)',
		hint: 'Extract the door price from text at the door path.',
	},
];
const CATEGORY_MAP = [
	{
		name: 'source_category',
		key: 'from',
		placeholder: 'Konzert',
		hint: 'The source’s category name; matched case-insensitively.',
	},
	{
		name: 'instance_category',
		key: 'to',
		datalist: 'cfg-instance-categories',
		placeholder: 'Kultur',
		hint: 'One of the instance’s categories.',
	},
];
const CATEGORY_RULE = [
	{ name: 'match_field', key: 'field' },
	{
		name: 'match_pattern',
		key: 'regex',
		placeholder: '(?i)workshop|bastel',
		hint: 'Go syntax; (?i) makes it case-insensitive, \\b marks a word boundary (“Aufführung” is not a “Führung”).',
	},
	{
		name: 'new_category',
		key: 'category',
		datalist: 'cfg-instance-categories',
		placeholder: 'Mitmachen',
		hint: 'One of the instance’s categories.',
	},
];
const MATCH = [
	{ name: 'rule', key: 'kind' },
	{ name: 'field', key: 'field' },
	{
		name: 'pattern',
		key: 'regex',
		placeholder: '(?i)weißensee|1308[68]',
		hint: 'Go syntax; (?i) makes it case-insensitive.',
	},
];

export {
	BOOL_TARGETS,
	CATEGORY_MAP,
	CATEGORY_RULE,
	EXTRACT,
	EXTRACT_ORDER,
	FORMAT_TARGETS,
	MATCH,
	PRICE,
	RULE,
	RULE_ORDER,
	TARGETS,
};
