/* The hand-written part of the schema of the files in sources/. The format
   is described in docs/schema.md. */
import { mappingFields } from './source-mapping.js';

/** @typedef {import('../resolve.js').Entry} Entry */

const TYPES = ['ical', 'rss', 'json', 'html', 'wcs', 'openlitfass'];
const MATCHED = ['title', 'location', 'organizer', 'category', 'description'];

/** @param {string[]} types */
const ofType = (...types) => ({ key: 'type', in: types });

/* a preset gives these keys: with one they are not shown, and what a loaded
   file overrides stays */
const withoutPreset = { key: 'preset', filled: /** @type {const} */ (false), keep: true };

/** @type {Entry} the variables a step reads from its response */
const collect = {
	control: 'map',
	required: true,
	key: { control: 'text', pattern: '[A-Za-z0-9_]+' },
	value: {
		control: 'object',
		keyOrder: ['selector', 'attr', 'path', 'regex', 'split'],
		fields: {
			selector: { control: 'text' },
			attr: { control: 'text' },
			path: { control: 'text' },
			regex: { control: 'text', raw: true },
			split: { control: 'text', raw: true },
		},
	},
};

/** @type {Entry} */
const matches = {
	section: 'rules',
	control: 'list',
	text: 'source.match',
	item: {
		keyOrder: ['field', 'regex'],
		fields: {
			// first the one that names an entry
			regex: { control: 'text', required: true },
			field: { control: 'select', choices: MATCHED, required: true },
		},
	},
};

/** @type {import('../resolve.js').Additions} */
export const source = {
	migrated: true,
	keyOrder: [
		'name',
		'label',
		'homepage',
		'priority',
		'preset',
		'params',
		'type',
		'url',
		'disabled',
		'ignoreRobots',
		'ignoreTdm',
		'ignoreNoindex',
		'permission',
		'authEnv',
		'itemsPath',
		'nextPath',
		'maxPages',
		'itemSelector',
		'sectionSelector',
		'extract',
		'mapping',
		'steps',
		'forEach',
		'maxRequests',
		'requestDelaySeconds',
		'daysAhead',
		'categories',
		'categorySeparator',
		'categoryFilter',
		'categoryAttributes',
		'timeoutSeconds',
		'include',
		'exclude',
		'area',
		'wcsTypeIds',
		'organizer',
		'locationDefault',
		'icalUTCAs',
		'categoryMap',
		'categoryRules',
		'familyFriendly',
		'place',
		'hours',
		'images',
	],
	sections: [
		{ id: 'preset', open: true },
		{ id: 'address', open: true },
		// only a text of the page (site/pages/source.md)
		{ id: 'openlitfass', open: true, when: [withoutPreset, ofType('openlitfass')] },
		{ id: 'permission' },
		{ id: 'name', open: true },
		{ id: 'fetching' },
		{ id: 'hours', when: ofType('ical', 'rss', 'json', 'html') },
		{ id: 'requests' },
		{ id: 'icalWcs', when: ofType('ical', 'wcs') },
		{ id: 'ical', when: ofType('ical') },
		{ id: 'wcs', when: ofType('wcs') },
		{ id: 'json', when: ofType('json') },
		{ id: 'html', when: ofType('html') },
		{ id: 'mapping', open: true, when: ofType('rss', 'json', 'html') },
		{ id: 'filters' },
		{ id: 'categoryFilter' },
		{ id: 'categoryMap' },
		{ id: 'categoryRules' },
		{ id: 'rules' },
		// the file name, a field of the page (kinds/source/page.js)
		{ id: 'file', open: true },
	],
	fields: {
		preset: { section: 'preset', control: 'custom', widget: 'preset' },
		params: {
			section: 'preset',
			control: 'custom',
			widget: 'preset',
			when: { key: 'preset', filled: true },
		},

		type: { section: 'address', control: 'select', choices: TYPES, required: true, when: withoutPreset },
		url: { section: 'address', control: 'text', required: true, when: withoutPreset },

		ignoreRobots: { section: 'permission', control: 'checkbox' },
		ignoreTdm: { section: 'permission', control: 'checkbox' },
		ignoreNoindex: { section: 'permission', control: 'checkbox' },
		permission: { section: 'permission', control: 'textarea' },
		authEnv: { section: 'permission', control: 'text' },

		label: { section: 'name', control: 'text' },
		homepage: { section: 'name', control: 'text', format: 'url' },
		name: { section: 'name', control: 'text' },
		priority: { section: 'name', control: 'number', default: 0 },
		disabled: { section: 'name', control: 'checkbox' },

		timeoutSeconds: {
			section: 'fetching',
			control: 'number',
			min: 1,
			max: 180,
			zeroUnset: true,
			default: 20,
		},

		hours: { section: 'hours', control: 'text', maxLength: 2000 },

		steps: {
			section: 'requests',
			control: 'list',
			when: withoutPreset,
			item: {
				keyOrder: ['type', 'url', 'collect'],
				fields: {
					url: { control: 'text', required: true },
					type: { control: 'select', choices: ['html', 'json'], default: 'html' },
					collect,
				},
			},
		},
		forEach: {
			section: 'requests',
			control: 'object',
			when: withoutPreset,
			fields: {
				var: { control: 'text', suggest: 'stepVariables' },
				param: { control: 'text' },
				batch: { control: 'number', min: 1, zeroUnset: true, default: 1 },
			},
		},
		maxRequests: { section: 'requests', control: 'number', min: 1, zeroUnset: true, default: 20 },
		requestDelaySeconds: { section: 'requests', control: 'number', min: 0, default: 0 },

		organizer: { section: 'icalWcs', control: 'text', when: withoutPreset },
		locationDefault: { section: 'icalWcs', control: 'text', when: withoutPreset },
		familyFriendly: { section: 'icalWcs', control: 'checkbox', when: withoutPreset },
		icalUTCAs: {
			section: 'ical',
			control: 'text',
			pattern: 'local|[+\\-]\\d{2}:?\\d{2}',
			when: withoutPreset,
		},
		wcsTypeIds: { section: 'wcs', control: 'lines', commas: true, when: withoutPreset },

		itemsPath: { section: 'json', control: 'text', when: withoutPreset },
		nextPath: { section: 'json', control: 'text', when: withoutPreset },
		maxPages: {
			section: 'json',
			control: 'number',
			min: 1,
			zeroUnset: true,
			default: 10,
			when: withoutPreset,
		},

		itemSelector: { section: 'html', control: 'text', required: true, when: withoutPreset },
		sectionSelector: { section: 'html', control: 'text', when: withoutPreset },
		extract: {
			section: 'html',
			control: 'map',
			when: withoutPreset,
			key: { control: 'text' },
			value: {
				control: 'object',
				short: 'selector',
				keyOrder: ['selector', 'attr', 'html', 'all', 'skip', 'regex'],
				fields: {
					selector: { control: 'text' },
					attr: { control: 'text' },
					html: { control: 'checkbox' },
					all: { control: 'checkbox' },
					skip: { control: 'number', min: 0, default: 0 },
					regex: { control: 'text' },
				},
			},
		},

		mapping: { section: 'mapping', control: 'members', when: withoutPreset, fields: mappingFields },

		daysAhead: { section: 'filters', control: 'number', min: 1, zeroUnset: true },
		place: { section: 'filters', control: 'text', suggest: 'places' },
		area: {
			section: 'filters',
			control: 'object',
			fields: {
				lat: { control: 'number', min: -90, max: 90 },
				lng: { control: 'number', min: -180, max: 180 },
				radiusKm: { control: 'number' },
			},
		},
		images: { section: 'filters', control: 'checkbox' },

		categorySeparator: { section: 'categoryFilter', control: 'text', raw: true },
		categoryFilter: {
			section: 'categoryFilter',
			control: 'object',
			fields: {
				deny: { control: 'custom', widget: 'deny' },
				allow: { control: 'lines' },
				include: { control: 'lines' },
				exclude: { control: 'lines' },
			},
		},
		categoryAttributes: {
			section: 'categoryFilter',
			control: 'custom',
			widget: 'familyFriendly',
			value: { control: 'object', fields: { familyFriendly: { control: 'checkbox' } } },
		},
		categories: { section: 'categoryFilter', control: 'lines', commas: true, deprecated: true },

		categoryMap: {
			section: 'categoryMap',
			control: 'map',
			key: { control: 'text' },
			value: { control: 'text', suggest: 'categories', required: true },
		},
		categoryRules: {
			section: 'categoryRules',
			control: 'list',
			item: {
				keyOrder: ['field', 'regex', 'category'],
				fields: {
					regex: { control: 'text', required: true },
					field: { control: 'select', choices: MATCHED, required: true },
					category: { control: 'text', suggest: 'categories', required: true },
				},
			},
		},
		include: matches,
		exclude: matches,

		status: { input: false, why: 'written by fetch' },
	},
};
