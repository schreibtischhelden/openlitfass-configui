/* Which table of which docs page documents which kind of file, and the keys
   that no table names, each with its reason.

   A nested object is checked only where a table of its own lists its keys.
   Keys described in prose, such as `{ "lat": …, "lng": … }`, are not checked,
   and neither is the content of a cell beyond the key, the default and the
   variable.

   Not listed: holidays.json has no fixed keys (the names of the day lists are
   the user's own), and settings.md describes the settings the site keeps in
   the browser, no file of an instance. */

const configuration = { page: 'configuration' };
const instance = { ...configuration, kind: 'instance' };
const source = { kind: 'source', page: 'sources' };
const types = { kind: 'source', page: 'source-types' };
const mapping = { kind: 'source', page: 'field-mapping' };
const inbox = { kind: 'inbox', page: 'inbox' };
const places = { kind: 'places', page: 'places' };
const categories = { page: 'categories' };

/** @type {import('./check.js').Spec[]} */
export const TABLES = [
	{ ...instance, heading: 'instance.json', complete: true, defaults: 'Default' },
	{
		...instance,
		heading: 'Limits of serve',
		column: 'instance.json',
		defaults: 'Default',
		variables: 'Variable',
	},
	{
		...instance,
		heading: 'Environment variables',
		column: 'Default',
		pattern: /`instance\.json` `([A-Za-z]+)`/,
		variables: 'Variable',
	},
	{ ...source, page: 'configuration', heading: 'Source files', complete: true },
	{ ...source, heading: 'Fields for every source', defaults: 'Default' },
	{ ...types, heading: 'HTML', at: ['extract.*'], complete: true },
	{ ...types, heading: 'Steps', at: ['steps.*.collect.*'], complete: true },
	{ ...categories, kind: 'source', heading: 'Filtering by category', at: ['categoryFilter'], complete: true },
	{ ...mapping, heading: 'Rules', at: ['mapping.title', 'mapping.cancelled'], complete: true },
	{ ...mapping, heading: 'Target fields', at: ['mapping'], complete: true },
	{ ...mapping, heading: 'Price', at: ['mapping.price'], complete: true },
	{ ...categories, kind: 'categories', heading: 'categories.json', at: ['', 'categories.*'], complete: true },
	{ ...inbox, heading: 'A single event', complete: true },
	{ ...inbox, heading: 'Recurring events', at: ['repeat'], complete: true },
	{ ...places, heading: 'places.json', at: ['places.*', ''], complete: true },
	{ ...places, heading: 'Sources of place details', at: ['places.*.origin.*'], complete: true },
];

/** @type {Record<string, Record<string, string>>} */
export const EXCEPTIONS = {
	inbox: {
		id: 'ignored: the id comes from the file name',
		lastSeen: 'ignored by the core',
		source: 'set by the core',
		sources: 'set by the core',
		aliases: 'set by the core',
		placeId: 'set by the core',
		imported: 'set by the core',
		descriptionLanguage: 'set by the core',
	},
	places: {
		holidayDates: 'output of the site build',
		'places.*.hoursRules': 'output of the site build',
		'places.*.hoursView': 'output of the site build',
		'places.*.hoursViews': 'output of the site build',
	},
};

/* Pending: documented with core 0.16.0 (openlitfass-docs PR 121). That pull
   request is merged at the release; until then the main branch of the docs
   describes 0.15. null: the key has no row yet. A text: the docs still give
   this default. The check fails as soon as the docs have caught up: empty
   the group then. */
/** @type {Record<string, Record<string, string | null>>} */
export const PENDING = {
	instance: {
		language: 'de',
		languages: null,
		contentLanguage: null,
		schemaVersion: null,
		mapTiles: null,
		mapArea: null,
		mapMinZoom: null,
		mapMaxZoom: null,
	},
	source: {
		hours: null,
		language: null,
		'mapping.dateRange': null,
		'mapping.endDate': null,
		'mapping.hours': null,
		translations: null,
	},
	places: { 'places.*.translations': null },
	inbox: { language: null },
};
