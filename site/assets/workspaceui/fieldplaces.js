/* openLitfass config: where the pages show a field of a file: the heading
   of its section and its label, so that a problem never names a field
   without its context. A key the table does not know stands for itself.
   No DOM. */

const under = (section, labels) =>
	Object.fromEntries(Object.entries(labels).map(([key, label]) => [key, [section, label]]));

const SOURCE = {
	...under('Preset', { preset: 'Preset', params: 'Preset values' }),
	...under('Type and address', { type: 'Type', url: 'URL' }),
	...under('Opt-out signals and permission', {
		ignoreRobots: 'Ignore robots',
		ignoreTdm: 'Ignore TDM',
		ignoreNoindex: 'Ignore noindex',
		permission: 'Permission',
		authEnv: 'Credentials variable',
	}),
	...under('Name and display', {
		label: 'Label',
		homepage: 'Homepage',
		name: 'Source name',
		priority: 'Priority',
		disabled: 'Source disabled',
		status: 'Status',
	}),
	...under('Fetching', { timeoutSeconds: 'Timeout seconds' }),
	...under('Opening hours', { hours: 'Opening hours' }),
	...under('Several requests', {
		steps: 'Steps',
		forEach: 'Repeat the main request',
		maxRequests: 'Maximum requests',
		requestDelaySeconds: 'Seconds between requests',
	}),
	...under('Options for iCalendar and WCS', {
		organizer: 'Organizer',
		locationDefault: 'Default location',
		familyFriendly: 'Family-friendly',
	}),
	...under('Options for iCalendar', { icalUTCAs: 'UTC times as' }),
	...under('Options for WCS', { wcsTypeIds: 'WCS type IDs' }),
	...under('Options for JSON', { itemsPath: 'Items path', nextPath: 'Next page path', maxPages: 'Max pages' }),
	...under('Options for HTML', {
		itemSelector: 'Item selector',
		sectionSelector: 'Section selector',
		extract: 'Values from the page',
	}),
	mapping: ['Field mapping'],
	...under('Filters', {
		daysAhead: 'Days ahead',
		place: 'Place',
		area: 'Area',
		images: 'Event images',
		categorySeparator: 'Category separator',
		categoryFilter: 'Category filter',
		categoryAttributes: 'Family-friendly categories',
		categories: 'Allowed categories',
		categoryMap: 'Category map',
		categoryRules: 'Category rules',
		include: 'Include and exclude rules',
		exclude: 'Include and exclude rules',
	}),
};

const AREA = { lat: 'Area latitude', lng: 'Area longitude', radiusKm: 'Area radius km' };

const INSTANCE = {
	...under('Name and texts', {
		name: 'Name',
		title: 'Title',
		shortName: 'Short name',
		description: 'Description',
		about: 'About',
	}),
	...under('Address, region and colour', {
		baseUrl: 'Base URL',
		userAgentContact: 'User-Agent contact',
		timezone: 'Time zone',
		language: 'Language',
		languages: 'Further languages',
		themeColor: 'Theme colour',
	}),
	...under('Links', {
		imprintUrl: 'Imprint URL',
		privacyUrl: 'Privacy URL',
		submitUrl: 'Submit URL',
		issuesUrl: 'Issues URL',
		showVersion: 'Show version',
	}),
	...under('Static pages and sitemap', { staticPages: 'Static pages', sitemap: 'Sitemap' }),
	...under('Embedding', { embed: 'Embed' }),
	...under('Merging events from several sources', { fuzzyMerge: 'Fuzzy merge' }),
	...under('Fetching sources', {
		fetchIntervalMinutes: 'Fetch interval',
		fetchTimeoutMinutes: 'Fetch timeout',
		maxEventsPerSource: 'Max events per source',
		maxConnections: 'Max connections',
		maxConnectionsPerClient: 'Max connections per client',
		httpCache: 'HTTP cache',
		httpCacheMaxMB: 'HTTP cache max MB',
		allowPrivateAddresses: 'Allow private addresses',
	}),
	...under('Serving', {
		headerTimeoutSeconds: 'Header timeout seconds',
		bodyTimeoutSeconds: 'Body timeout seconds',
		idleTimeoutSeconds: 'Idle timeout seconds',
		stallTimeoutSeconds: 'Stall timeout seconds',
		crowdedStallTimeoutSeconds: 'Crowded stall timeout seconds',
		minRateGraceSeconds: 'Min rate grace seconds',
		minRateBytesPerSecond: 'Min rate bytes per second',
		maxHeaderBytes: 'Max header bytes',
		shutdownDelaySeconds: 'Shutdown delay seconds',
		logClientIp: 'Log client addresses',
	}),
	...under('Monitoring', {
		publicHealthz: 'Public healthz',
		metrics: 'Metrics',
		detailedStatus: 'Detailed status',
		logFormat: 'Log format',
		logLevel: 'Log level',
	}),
	schemaVersion: ['File format'],
};

const INBOX = {
	...under('Event', {
		title: 'Title',
		date: 'Date',
		startTime: 'Start time',
		endTime: 'End time',
		category: 'Category',
		categories: 'Further categories',
		description: 'Description',
		organizer: 'Organizer',
		url: 'Link',
		image: 'Image',
	}),
	...under('Location', { location: 'Location', place: 'Place' }),
	...under('Price and attributes', { price: 'Price' }),
	repeat: ['Recurring event'],
};

const REPEAT = {
	weekdays: 'Weekdays',
	from: 'From',
	until: 'Until',
	dates: 'Additional dates',
	except: 'Except',
	daysAhead: 'Days ahead',
};

const TABLES = {
	source: SOURCE,
	instance: INSTANCE,
	inbox: INBOX,
	categories: { categories: ['Categories'], fallback: ['Fallback', 'Fallback category'] },
	places: { places: ['Places'], types: ['Place types'], publicHolidays: ['Public holidays'] },
	holidays: { lists: ['Day lists'] },
};

/* the fields below a key that have labels of their own */
const INNER = { 'source.area': AREA, 'inbox.repeat': REPEAT };

/**
 * @param {string} kind of the file (corecheck.kindOf)
 * @param {string} key a field as the check names it, e.g. "steps[0].url"
 * @returns {string[]} the section and, below it, the label and inner keys
 */
function fieldPlace(kind, key) {
	const [top, ...rest] = key.split('.').map((part) => part.replace(/\[\d+\]$/, ''));
	const known = TABLES[kind] && Object.hasOwn(TABLES[kind], top) ? TABLES[kind][top] : null;
	const inner = INNER[`${kind}.${top}`];
	if (inner && rest.length && inner[rest[0]]) return [known[0], inner[rest[0]]];
	return (known || [top]).concat(rest);
}

export { fieldPlace };
