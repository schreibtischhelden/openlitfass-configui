/* The hand-written part of the schema of the files in inbox/. The format is described
   in docs/schema.md. */
import { LANGUAGE_PATTERN } from './instance.js';

const setByCore = { input: /** @type {const} */ (false), why: 'set by the core' };

/* a day (YYYY-MM-DD) or, for a season, month and day (MM-DD) */
const DAY_OR_MONTH_DAY = '(\\d{4}-)?\\d{2}-\\d{2}';
const TIME = '([01]\\d|2[0-3]):[0-5]\\d';

/* the period says when the weekdays apply */
const withWeekdays = { key: 'weekdays', filled: /** @type {const} */ (true) };

/** @type {import('../resolve.js').Additions} */
export const inbox = {
	keyOrder: [
		'title',
		'date',
		'startTime',
		'endTime',
		'category',
		'categories',
		'description',
		'language',
		'location',
		'organizer',
		'url',
		'image',
		'price',
		'ticketRequired',
		'registrationRequired',
		'familyFriendly',
		'cancelled',
		'postponed',
		'soldOut',
		'place',
		'repeat',
	],
	sections: [
		{ id: 'event', open: true },
		{ id: 'location' },
		{ id: 'price' },
		{ id: 'repeat' },
		// the file name, a field of the page (kinds/inbox/page.js)
		{ id: 'file', open: true },
	],
	fields: {
		title: { section: 'event', control: 'text', required: true },
		date: { section: 'event', control: 'text', format: 'date', pattern: '\\d{4}-\\d{2}-\\d{2}' },
		startTime: { section: 'event', control: 'text', format: 'time', pattern: TIME },
		endTime: { section: 'event', control: 'text', format: 'time', pattern: TIME },
		category: { section: 'event', control: 'text', suggest: 'categories' },
		categories: { section: 'event', control: 'lines' },
		description: { section: 'event', control: 'textarea' },
		language: { section: 'event', control: 'text', pattern: LANGUAGE_PATTERN },
		organizer: { section: 'event', control: 'text' },
		url: { section: 'event', control: 'text', format: 'url' },
		image: { section: 'event', control: 'text', format: 'url' },

		location: {
			section: 'location',
			control: 'object',
			fields: {
				name: { control: 'text' },
				address: { control: 'text' },
				lat: { control: 'number', min: -90, max: 90 },
				lng: { control: 'number', min: -180, max: 180 },
			},
		},
		place: { section: 'location', control: 'text', suggest: 'places' },

		price: {
			section: 'price',
			control: 'custom',
			widget: 'price',
			fields: {
				// an event without a price is free; with this default, false is always written
				free: { control: 'checkbox', default: true },
				amount: { control: 'number', min: 0, step: 0.01 },
				advance: { control: 'number', min: 0, step: 0.01 },
				door: { control: 'number', min: 0, step: 0.01 },
			},
		},
		ticketRequired: { section: 'price', control: 'checkbox' },
		registrationRequired: { section: 'price', control: 'checkbox' },
		familyFriendly: { section: 'price', control: 'checkbox' },
		cancelled: { section: 'price', control: 'checkbox' },
		postponed: { section: 'price', control: 'checkbox' },
		soldOut: { section: 'price', control: 'checkbox' },

		repeat: {
			section: 'repeat',
			control: 'object',
			fields: {
				weekdays: { control: 'choices', choices: ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'] },
				from: { control: 'text', pattern: DAY_OR_MONTH_DAY, when: withWeekdays },
				until: { control: 'text', pattern: DAY_OR_MONTH_DAY, when: withWeekdays },
				dates: { control: 'lines', commas: true },
				except: { control: 'lines', commas: true },
				daysAhead: { control: 'number', min: 1, zeroUnset: true, default: 60 },
			},
		},

		id: { input: false, why: 'ignored: the id comes from the file name' },
		assumedDuration: setByCore,
		showEstimatedEnd: setByCore,
		lastSeen: { input: false, why: 'ignored by the core' },
		source: setByCore,
		sources: setByCore,
		aliases: setByCore,
		placeId: setByCore,
		imported: setByCore,
		descriptionLanguage: setByCore,
	},
};
