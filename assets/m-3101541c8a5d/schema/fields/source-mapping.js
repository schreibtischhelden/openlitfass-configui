/* The field mapping of the files in sources/: one entry per field of an
   event. The targets share their fields and texts (texts/en/source-mapping.js). */

/** @typedef {import('../resolve.js').Entry} Entry */

const withoutFormat = {
	input: /** @type {const} */ (false),
	why: 'the core parses only start, end and endDate with a format',
};

/** @type {Record<string, Entry>} */
const reading = {
	path: { control: 'text' },
	template: { control: 'text' },
	regex: { control: 'text' },
};

/** @type {Entry} */
const value = {
	control: 'object',
	text: 'source.mapping.target',
	keyOrder: ['path', 'regex', 'format', 'default', 'template'],
	fields: { ...reading, default: { control: 'text' }, format: withoutFormat },
};

/** @type {Entry} */
const time = {
	...value,
	fields: { ...reading, format: { control: 'text' }, default: { control: 'text' } },
};

/** @type {Entry} */
const flag = {
	control: 'object',
	text: 'source.mapping.flag',
	fields: { path: { control: 'text' }, equals: { control: 'text' } },
};

/** @type {Entry} */
const price = {
	control: 'object',
	fields: {
		amountPath: { control: 'text' },
		freePath: { control: 'text' },
		unknownIfMissing: { control: 'checkbox', default: true },
		amountRegex: { control: 'text' },
		advancePath: { control: 'text' },
		advanceRegex: { control: 'text' },
		doorPath: { control: 'text' },
		doorRegex: { control: 'text' },
	},
};

/** @type {Record<string, Entry>} in the order they are offered and saved */
export const mappingFields = {
	sourceId: value,
	title: value,
	description: value,
	category: value,
	organizer: value,
	url: value,
	image: value,
	locationName: value,
	locationAddress: value,
	locationLat: value,
	locationLng: value,
	placeRef: value,
	start: time,
	end: time,
	date: value,
	startTime: value,
	endTime: value,
	duration: value,
	dateRange: value,
	endDate: time,
	hours: value,
	price,
	ticketRequired: flag,
	registrationRequired: flag,
	familyFriendly: flag,
	cancelled: flag,
	postponed: flag,
	soldOut: flag,
};
