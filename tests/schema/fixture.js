/* A kind of file that only the tests know, with every shape the schema can
   describe: its generated part, additions and texts. */

/** @type {import('../../site/assets/schema/resolve.js').CoreNode} */
export const node = {
	o: {
		type: 's',
		name: 's',
		pages: 'i',
		open: 'b',
		tags: { l: 's' },
		area: { o: { lat: 'f', lng: 'f' } },
		steps: { l: { o: { url: 's', note: 's' } } },
		labels: { m: 's' },
		extract: { m: { c: { selector: 's', all: 'b' } } },
		title: { o: { path: 's', format: 's' } },
		start: { o: { path: 's', format: 's' } },
		params: { m: 's' },
		status: { o: { lastError: 's' } },
	},
};

/** @type {import('../../site/assets/schema/resolve.js').Entry} */
const rule = {
	control: 'object',
	section: 'main',
	text: 'fixture.rule',
	fields: { path: { control: 'text' }, format: { input: false, why: 'only start has a format' } },
};

/** @type {import('../../site/assets/schema/resolve.js').Additions} */
export const additions = {
	migrated: true,
	file: (obj) => `fixtures/${obj.name}.json`,
	keyOrder: ['name', 'type'],
	sections: [
		{ id: 'main', open: true },
		{ id: 'more', when: { key: 'type', in: ['json'] } },
	],
	fields: {
		type: { section: 'main', control: 'select', required: true, choices: ['json', 'html'] },
		name: { section: 'main', control: 'text', required: true },
		pages: { section: 'more', control: 'number', min: 1, default: 10, when: { key: 'type', in: ['json'] } },
		open: { section: 'more', control: 'checkbox', env: 'OL_OPEN' },
		tags: { section: 'main', control: 'lines', deprecated: true },
		area: {
			section: 'main',
			control: 'object',
			fields: { lat: { control: 'number', min: -90, max: 90 }, lng: { control: 'number' } },
		},
		steps: {
			section: 'main',
			control: 'list',
			item: {
				keyOrder: ['note'],
				sections: [
					{ id: 'request', open: true },
					{ id: 'notes', when: { key: 'url', in: ['x'] } },
				],
				fields: {
					url: { section: 'request', control: 'text' },
					note: { section: 'notes', control: 'textarea', when: [{ key: 'url', in: ['x'] }] },
				},
			},
		},
		labels: { section: 'main', control: 'map', key: { control: 'text' }, value: { control: 'text' } },
		extract: {
			section: 'main',
			control: 'map',
			value: {
				control: 'object',
				short: 'selector',
				fields: { selector: { control: 'text' }, all: { control: 'checkbox' } },
			},
		},
		title: rule,
		start: { ...rule, fields: { ...rule.fields, format: { control: 'text' } } },
		params: { section: 'main', control: 'custom', widget: 'params' },
		status: { input: false, why: 'written by fetch', keep: 'file' },
	},
};

const labelled = [
	...['type', 'name', 'pages', 'open', 'tags', 'area', 'area.lat', 'area.lng', 'steps', 'steps.*.url', 'steps.*.note'],
	...['labels', 'labels.key', 'labels.*', 'extract', 'extract.*', 'extract.*.selector', 'extract.*.all'],
	...['title', 'start', 'rule.path', 'rule.format', 'params'],
];

/** @type {import('../../site/assets/texts/t.js').Texts} */
export const texts = {
	'fixture.section.main.title': 'Main',
	'fixture.section.more.title': 'More',
	'fixture.section.more.empty': 'Less common settings',
	'fixture.steps.*.section.request.title': 'Request',
	'fixture.steps.*.section.notes.title': 'Notes',
	...Object.fromEntries(labelled.map((path) => [`fixture.${path}.label`, path])),
};

export const widgets = new Set(['params']);
