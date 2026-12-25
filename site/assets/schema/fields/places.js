/* The hand-written part of the schema of places.json. The format is described
   in docs/schema.md. */

/** @typedef {import('../resolve.js').Entry} Entry */

const OUTPUT = 'written by the site build; the core ignores the key in this file';

/* http or https, without user information, as the core takes it */
const WEB_ADDRESS = '[Hh][Tt][Tt][Pp][Ss]?://[^\\s/?#@]+([/?#]\\S*)?';

/** @type {Entry} the sources of the details, by the key of the detail */
const origin = {
	section: 'origin',
	control: 'map',
	key: {
		control: 'select',
		choices: ['address', 'description', 'hours', 'openingHours', 'season', 'url'],
	},
	value: {
		control: 'object',
		fields: {
			name: { control: 'text', required: true, maxLength: 100 },
			url: { control: 'text', format: 'url', pattern: WEB_ADDRESS },
			checked: { control: 'text', format: 'date' },
			unconfirmed: { control: 'checkbox' },
		},
	},
};

/** @type {import('../resolve.js').Additions} */
export const places = {
	migrated: true,
	file: 'places.json',
	sections: [
		{ id: 'types', open: true },
		{ id: 'places', open: true },
		{ id: 'holidays', open: true },
	],
	fields: {
		types: {
			section: 'types',
			control: 'list',
			required: true,
			item: {
				fields: {
					name: { control: 'text', required: true, unique: true },
					icon: { control: 'icon', required: true },
				},
			},
		},
		places: {
			section: 'places',
			control: 'list',
			item: {
				keyOrder: ['id'],
				sections: [{ id: 'basics', open: true }, { id: 'hours' }, { id: 'matching' }, { id: 'origin' }],
				fields: {
					name: { section: 'basics', control: 'text', required: true },
					id: {
						section: 'basics',
						control: 'text',
						required: true,
						unique: true,
						maxLength: 81,
						pattern: '[a-z0-9]+(-[a-z0-9]+)*',
					},
					type: { section: 'basics', control: 'text', required: true, suggest: 'placeTypes' },
					description: { section: 'basics', control: 'textarea' },
					address: { section: 'basics', control: 'text' },
					lat: { section: 'basics', control: 'number', min: -90, max: 90 },
					lon: { section: 'basics', control: 'number', min: -180, max: 180 },
					url: { section: 'basics', control: 'text', format: 'url', pattern: WEB_ADDRESS },
					openingHours: { section: 'hours', control: 'text' },
					season: { section: 'hours', control: 'text' },
					hours: { section: 'hours', control: 'text' },
					match: { section: 'matching', control: 'lines' },
					refs: { section: 'matching', control: 'lines' },
					origin,
					hoursRules: { input: false, why: OUTPUT },
					hoursView: { input: false, why: OUTPUT },
					hoursViews: { input: false, why: OUTPUT },
				},
			},
		},
		publicHolidays: { section: 'holidays', control: 'text', suggest: 'dayLists' },
		holidayDates: { input: false, why: OUTPUT },
	},
};
