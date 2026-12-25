/* English texts of the field mapping of the files in sources/, keyed by JSON
   path; see docs/schema.md. */
import { mappingFields } from '../../schema/fields/source-mapping.js';

/* the targets are named as in the file */
const targets = Object.fromEntries(Object.keys(mappingFields).map((name) => [`source.mapping.${name}.label`, name]));

/** @type {import('../t.js').Texts} */
export const sourceMapping = {
	...targets,

	'source.mapping.label': 'Rules',
	'source.mapping.add': 'Add rule',
	'source.mapping.empty': 'No rules yet: an event needs at least a title and a date.',
	'source.mapping.key.label': 'Target field',
	'source.mapping.key.hint': 'The field of the event that the rule fills.',

	'source.mapping.target.error.required': 'Enter “Path”, “Template” or “Default”.',
	'source.mapping.target.path.label': 'Path',
	'source.mapping.target.path.hint':
		'JSON: dot path into one item (tags.0 = first tag). RSS: tag name in lower case (content:encoded → encoded), attributes as tag@attribute (enclosure@url). HTML: a name from “Values from the page”, or section.',
	'source.mapping.target.path.example': 'location.title',
	'source.mapping.target.template.label': 'Template',
	'source.mapping.target.template.hint':
		'Instead of a path: combine several values; {a|b} takes the first non-empty one.',
	'source.mapping.target.template.example': '{street}, {zip} {city}',
	'source.mapping.target.regex.label': 'Regex',
	'source.mapping.target.regex.hint': 'Extract part of the value (Go syntax).',
	'source.mapping.target.format.label': 'Format',
	'source.mapping.target.format.hint':
		'Go time layout or RFC3339, RFC1123Z, RFC1123; several separated by |. endDate also reads ISO and German dates without one.',
	'source.mapping.target.format.example': '2 Jan 2006 15:04|2 Jan 2006',
	'source.mapping.target.default.label': 'Default',
	'source.mapping.target.default.hint': 'Used when path or template yields nothing.',

	'source.mapping.flag.error.required': 'Enter “Path”.',
	'source.mapping.flag.path.label': 'Path',
	'source.mapping.flag.path.hint':
		'JSON: dot path into one item. RSS: tag name in lower case. HTML: a name from “Values from the page”.',
	'source.mapping.flag.path.example': 'status',
	'source.mapping.flag.equals.label': 'Equals',
	'source.mapping.flag.equals.hint': 'Texts that count as true, separated by |.',
	'source.mapping.flag.equals.example': 'cancelled|canceled',

	'source.mapping.dateRange.hint':
		'Reads both days of an event over several days from one value, such as 5. Dezember 2026 – 15. Januar 2027 (or a single date), and sets the date over start and date.',
	'source.mapping.endDate.hint':
		'The last day of an event over several days that starts on date or start; an end on a later day, at least 24 hours after a timed start, does the same.',
	'source.mapping.hours.hint':
		'The event’s own opening hours in OpenStreetMap opening_hours syntax, for example Tu-Su 11:00-18:00; PH off.',

	'source.mapping.price.error.required': 'Enter a path to the price, or tick “Price unknown if no price is found”.',
	'source.mapping.price.amountPath.label': 'Amount path',
	'source.mapping.price.amountPath.hint': 'Path to the amount in euros, also as text; 0 or missing = free.',
	'source.mapping.price.amountPath.example': 'price.amount',
	'source.mapping.price.freePath.label': 'Free path',
	'source.mapping.price.freePath.hint': 'Path to an explicit Boolean “free”; takes precedence.',
	'source.mapping.price.unknownIfMissing.label': 'Price unknown if no price is found',
	'source.mapping.price.unknownIfMissing.hint':
		'A missing price (amount, or advance and door) means “price unknown” instead of free.',
	'source.mapping.price.amountRegex.label': 'Amount regex',
	'source.mapping.price.amountRegex.hint':
		'Extract the amount from free text at the amount path; “frei” counts as free.',
	'source.mapping.price.amountRegex.example': '(?i)eintritt\\W{0,3}(frei)|(\\d+(?:,\\d+)?)\\s*€',
	'source.mapping.price.advancePath.label': 'Advance path',
	'source.mapping.price.advancePath.hint':
		'Path to the advance-sale price (Vorverkauf, shown as VVK). Use advance and door instead of the amount when the source says which price it gives.',
	'source.mapping.price.advancePath.example': 'vvk',
	'source.mapping.price.advanceRegex.label': 'Advance regex',
	'source.mapping.price.advanceRegex.hint': 'Extract the advance price from text at the advance path.',
	'source.mapping.price.advanceRegex.example': '(\\d+(?:[.,]\\d+)?)',
	'source.mapping.price.doorPath.label': 'Door path',
	'source.mapping.price.doorPath.hint':
		'Path to the box-office price (Abendkasse, shown as AK). A price of 0 next to an advance price above 0 means “not given”.',
	'source.mapping.price.doorPath.example': 'ak',
	'source.mapping.price.doorRegex.label': 'Door regex',
	'source.mapping.price.doorRegex.hint': 'Extract the door price from text at the door path.',
	'source.mapping.price.doorRegex.example': '(\\d+(?:[.,]\\d+)?)',
};
