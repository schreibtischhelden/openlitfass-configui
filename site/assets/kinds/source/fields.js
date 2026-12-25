/* openLitfass config: sources/<name>.json: the fields of the source
   itself, by JSON key. The fields of its lists are in mappingfields.js and
   requestfields.js. No DOM. */
/** @import { Field } from '../../descriptors.js' */

const TYPES = ['ical', 'rss', 'json', 'html', 'wcs', 'openlitfass'];
// sections of the page (heading ids) and the types they apply to
const SOURCE_SECTIONS = {
	'options-for-icalendar-and-wcs': ['ical', 'wcs'],
	'options-for-icalendar': ['ical'],
	'options-for-wcs': ['wcs'],
	'opening-hours': ['ical', 'rss', 'json', 'html'],
	'options-for-json': ['json'],
	'options-for-html': ['html'],
	'field-mapping': ['rss', 'json', 'html'],
	'another-openlitfass-instance': ['openlitfass'],
};
/** @type {Field[]} */
const SOURCE_COMMON = [
	{ name: 'type', key: 'type' },
	{
		name: 'url',
		key: 'url',
		placeholder: 'https://example.org/events.ics',
		hint: 'The feed, API or page to fetch; for wcs and openlitfass the site’s base URL.',
	},
	{
		name: 'label',
		key: 'label',
		placeholder: 'Freilichtbühne Weißensee',
		hint: 'Display name, shown as “Quelle: …” and on the About page.',
	},
	{
		name: 'homepage',
		key: 'homepage',
		placeholder: 'https://example.org',
		hint: 'The organiser’s website, linked in the list of sources.',
	},
	{
		name: 'source_name',
		key: 'name',
		hint: 'Stable identifier in logs, metrics and events.json. Default: the file name; usually leave it empty.',
	},
	{
		name: 'priority',
		key: 'priority',
		type: 'int',
		placeholder: '0',
		hint: 'Which version wins when sources overlap: the venue’s own source higher (e.g. 10) than an aggregator (0 or negative).',
	},
	{ name: 'source_disabled', key: 'disabled', type: 'bool', hint: 'Skip the source without deleting the file.' },
	{
		name: 'ignore_robots',
		key: 'ignoreRobots',
		type: 'bool',
		hint: 'Only with the publisher’s permission: fetch the source even if the site’s robots.txt disallows it. Off by default; openLitfass checks robots.txt before every request.',
	},
	{
		name: 'ignore_tdm',
		key: 'ignoreTdm',
		type: 'bool',
		hint: 'Only with the publisher’s permission: fetch the source even if the site reserves text and data mining (TDMRep /.well-known/tdmrep.json, tdm-reservation header or meta tag).',
	},
	{
		name: 'ignore_noindex',
		key: 'ignoreNoindex',
		type: 'bool',
		hint: 'Only with the publisher’s permission: use the source even if it says noindex, none or noarchive (X-Robots-Tag header, robots meta tag).',
	},
	{
		name: 'permission',
		key: 'permission',
		placeholder: 'E-Mail von Erika Muster (Kulturhaus), 2026-12-01: Abruf trotz robots.txt erlaubt',
		hint: 'Why this source may be used: a licence, or who allowed what and when. Fill it in whenever you tick an Ignore box. openLitfass does not read it.',
	},
	{
		name: 'credentials_variable',
		key: 'authEnv',
		placeholder: 'OL_AUTH_VERANSTALTER',
		attrs: { autocomplete: 'off', spellcheck: 'false' },
		hint: 'Only the NAME of the environment variable that holds the credentials the publisher granted (OL_AUTH_ followed by A–Z, 0–9, _). Never the password or token itself: source files are public. https URLs only; the test mode below cannot use credentials.',
	},
];
/** @type {Field[]} */
const SOURCE_FILTERS = [
	{
		name: 'days_ahead',
		key: 'daysAhead',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '60',
		hint: 'Keep only events up to N days ahead. wcs: request window (default 30); ical: recurrences are expanded this far (default 180).',
	},
	{
		name: 'place',
		key: 'place',
		datalist: 'cfg-instance-places',
		placeholder: 'brotfabrik',
		hint: 'Link every event to this place of places.json (id or ref); for sources with a single venue.',
	},
	{
		name: 'category_separator',
		key: 'categorySeparator',
		type: 'raw',
		placeholder: ', ',
		attrs: { spellcheck: 'false', autocomplete: 'off' },
		hint: 'Splits the source’s category value into several, e.g. “, ” (spaces count). Empty: one category per event.',
	},
	{
		name: 'deny_categories',
		key: 'categoryFilter.deny',
		type: 'lines',
		placeholder: 'Ausstellung',
		hint: 'One category of the source per line. Events with one of them are dropped, unless they also have an allowed one. Matched case-insensitively.',
	},
	{
		name: 'deny_events_without_a_category',
		type: 'meta',
		hint: 'Drops events for which the source gives no category, unless allowed.',
	},
	{
		name: 'allow_categories',
		key: 'categoryFilter.allow',
		type: 'lines',
		placeholder: 'Führungen',
		hint: 'Takes an event back that “Deny” would drop. One per line.',
	},
	{
		name: 'include_categories',
		key: 'categoryFilter.include',
		type: 'lines',
		hint: 'Of an event’s categories, only these are kept (it is not dropped). One per line; empty: keep all.',
	},
	{
		name: 'exclude_categories',
		key: 'categoryFilter.exclude',
		type: 'lines',
		placeholder: 'Kinder',
		hint: 'These categories are removed from the event (it is not dropped). One per line.',
	},
	{
		name: 'family-friendly_categories',
		type: 'meta',
		fills: ['categoryAttributes.*.familyFriendly'],
		placeholder: 'Kinder',
		hint: 'Events that have one of these categories of the source are marked as family-friendly. One per line.',
	},
	{
		name: 'timeout_seconds',
		key: 'timeoutSeconds',
		type: 'int',
		attrs: { min: '1', max: '180' },
		placeholder: '20',
		hint: 'Time limit for fetching this source, for pages that render slowly. Empty: the default, 20; at most 180.',
	},
	{
		name: 'area_latitude',
		key: 'area.lat',
		type: 'number',
		placeholder: '52.553',
		attrs: { step: 'any', min: '-90', max: '90' },
	},
	{
		name: 'area_longitude',
		key: 'area.lng',
		type: 'number',
		placeholder: '13.462',
		attrs: { step: 'any', min: '-180', max: '180' },
	},
	{
		name: 'area_radius_km',
		key: 'area.radiusKm',
		type: 'number',
		placeholder: '2',
		attrs: { step: 'any', min: '0' },
		hint: 'Keep only events within this radius around the point. An event counts with its own coordinates, else with those of its place in places.json; events without coordinates are dropped. Applied by the fetch run, not by the test below.',
	},
	{
		name: 'event_images',
		key: 'images',
		type: 'bool',
		hint: 'Keep the event images the source provides (iCal IMAGE/ATTACH, mapping “image”). Off by default because licences vary; only https URLs are kept, and the image is linked, never copied.',
	},
];
/* the venue's opening hours, read by the types of the 'opening-hours'
   section (and by presets) */
/** @type {Field[]} */
const SOURCE_HOURS = [
	{
		name: 'opening_hours',
		key: 'hours',
		placeholder: 'Tu-Su 11:00-18:00; PH off',
		attrs: { maxlength: '2000', spellcheck: 'false' },
		hint: 'The venue’s opening hours in OpenStreetMap opening_hours syntax, the same as on the Places page: weekdays (Mo-Fr, Sa,Su, PH), times (09:00-18:00), seasons (Apr-Sep …) and exceptions (Dec 24-26 off), rules separated by “;”. Used for events over several days where neither the event nor its place has hours. An invalid value makes the source fail; PH needs the day list of the public holidays in places.json.',
	},
];
const hasHours = (type) => SOURCE_SECTIONS['opening-hours'].indexOf(type) >= 0;
/* iCalendar and WCS sources share fields */
/** @type {Field[]} */
const ICAL_AND_WCS = [
	{
		name: 'organizer',
		key: 'organizer',
		placeholder: 'Beispiel-Bühne',
		hint: 'ical: used when an event has no ORGANIZER. wcs: organiser of every event.',
	},
	{
		name: 'default_location',
		key: 'locationDefault',
		placeholder: 'Beispiel-Bühne, Musterstraße 5, 12345 Berlin',
		hint: 'Venue for events without one: “Venue, Street 1, 12345 City”.',
	},
	{
		name: 'family-friendly',
		key: 'familyFriendly',
		type: 'bool',
		hint: 'Mark every event of this source as family-friendly.',
	},
];
/** @type {Field[]} */
const ICAL_ONLY = [
	{
		name: 'utc_times_as',
		key: 'icalUTCAs',
		attrs: { pattern: 'local|[+\\-]\\d{2}:?\\d{2}' },
		placeholder: '+01:00',
		hint: 'Only for exporters that mark local times as UTC (…Z) after subtracting a fixed offset, so summer events show an hour late: “+01:00”, or “local” to ignore the Z. Leave empty for correct feeds.',
	},
];
/** @type {Field[]} */
const WCS_ONLY = [
	{
		name: 'wcs_type_ids',
		key: 'wcsTypeIds',
		type: 'intlist',
		placeholder: '27, 28, 29, 30',
		hint: 'Comma-separated. The content[wcs_type][] values of the admin-ajax.php request in the browser’s Network tab. Without them the plugin’s demo classes come along.',
	},
];
/** @type {Record<string, Field[]>} */
const SOURCE_BY_TYPE = {
	ical: ICAL_AND_WCS.concat(ICAL_ONLY),
	wcs: ICAL_AND_WCS.concat(WCS_ONLY),
	json: [
		{
			name: 'items_path',
			key: 'itemsPath',
			placeholder: 'data.items',
			hint: 'Dot path to the array of events in the response; empty if the response is the array.',
		},
		{
			name: 'next_page_path',
			key: 'nextPath',
			placeholder: 'next_rest_url',
			hint: 'Dot path to the URL of the next page, for paginated APIs.',
		},
		{
			name: 'max_pages',
			key: 'maxPages',
			type: 'int',
			attrs: { min: '1' },
			placeholder: '10',
			hint: 'Page limit. Default: 10.',
		},
	],
	html: [
		{
			name: 'item_selector',
			key: 'itemSelector',
			placeholder: '#events .event',
			hint: 'CSS selector of one event container.',
		},
		{
			name: 'section_selector',
			key: 'sectionSelector',
			placeholder: 'h3.program_date1',
			hint: 'Optional: headings that group the entries after them; their text is the value “section”.',
		},
	],
};
const SOURCE_ORDER = [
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
];

/* "categories" is deprecated in favour of categoryFilter; its field is only
   shown for a file that has the key, so that the values stay editable */
/** @type {Field[]} */
const DEPRECATED = [
	{
		name: 'allowed_categories',
		key: 'categories',
		type: 'list',
		datalist: 'cfg-instance-categories',
		hint: 'Deprecated: the core logs a warning. Use the category filter above instead. Comma-separated allowlist, applied after the category map.',
	},
];

/* built from the presets of the core, not from field descriptors */
const PRESET_FIELDS = [{ name: 'preset', type: 'meta', fills: ['preset', 'params'] }];

// keys a preset-based file keeps as they are: the preset provides them,
// the file may override them, the preset form doesn't edit them
const PRESET_KEEP = [
	'type',
	'url',
	'itemsPath',
	'nextPath',
	'maxPages',
	'itemSelector',
	'sectionSelector',
	'extract',
	'mapping',
	'wcsTypeIds',
	'organizer',
	'locationDefault',
	'icalUTCAs',
	'familyFriendly',
	'steps',
	'forEach',
];

function sourceFields(type) {
	return SOURCE_COMMON.concat(SOURCE_BY_TYPE[type] || [], SOURCE_FILTERS);
}

export {
	DEPRECATED,
	hasHours,
	PRESET_FIELDS,
	PRESET_KEEP,
	SOURCE_BY_TYPE,
	SOURCE_COMMON,
	SOURCE_FILTERS,
	SOURCE_HOURS,
	SOURCE_ORDER,
	SOURCE_SECTIONS,
	sourceFields,
	TYPES,
};
