/* English texts of the form for the files in sources/, keyed by JSON path; see
   docs/schema.md. */
import { sourceMapping } from './source-mapping.js';

/** @type {import('../t.js').Texts} */
const sections = {
	'source.section.preset.title': 'Preset',
	'source.section.preset.empty': 'For platforms that many sites use',
	'source.section.address.title': 'Type and address',
	'source.section.openlitfass.title': 'Another openLitfass instance',
	'source.section.openlitfass.empty': 'What such a source takes over',
	'source.section.permission.title': 'Opt-out signals and permission',
	'source.section.permission.empty': 'What the publisher allows, and credentials',
	'source.section.name.title': 'Name and display',
	'source.section.fetching.title': 'Fetching',
	'source.section.hours.title': 'Opening hours',
	'source.section.hours.empty': 'For a venue with events over several days',
	'source.section.requests.title': 'Several requests',
	'source.section.requests.empty': 'Most sources need none of this',
	'source.section.icalWcs.title': 'Options for iCalendar and WCS',
	'source.section.icalWcs.empty': 'Organizer and location of events without one',
	'source.section.ical.title': 'Options for iCalendar',
	'source.section.ical.empty': 'Only for feeds with wrong UTC times',
	'source.section.wcs.title': 'Options for WCS',
	'source.section.wcs.empty': 'Which classes to take',
	'source.section.json.title': 'Options for JSON',
	'source.section.json.empty': 'Where the events are in the response',
	'source.section.html.title': 'Options for HTML',
	'source.section.mapping.title': 'Field mapping',
	'source.section.mapping.empty': 'How an item of the source becomes an event',
	'source.section.filters.title': 'Filters',
	'source.section.filters.empty': 'Which events to keep',
	'source.section.categoryFilter.title': 'Category filter',
	'source.section.categoryFilter.empty': 'Decide by the source’s own categories',
	'source.section.categoryMap.title': 'Category map',
	'source.section.categoryMap.empty': 'Translate the source’s categories',
	'source.section.categoryRules.title': 'Category rules',
	'source.section.categoryRules.empty': 'Set the category by pattern',
	'source.section.rules.title': 'Include and exclude rules',
	'source.section.rules.empty': 'Keep or drop events by pattern',
	'source.section.file.title': 'File',
};

/** @type {import('../t.js').Texts} */
const requests = {
	'source.steps.label': 'Steps',
	'source.steps.hint':
		'Each step fetches a page before the main request and collects variables from it; the steps run in the order of the list.',
	'source.steps.add': 'Add step',
	'source.steps.empty': 'No steps: one main request to the URL.',
	'source.steps.*.type.label': 'Step type',
	'source.steps.*.type.hint':
		'How the step’s response is read: an HTML page with CSS selectors, or JSON with dot paths.',
	'source.steps.*.type.choice.html': 'HTML page',
	'source.steps.*.type.choice.json': 'JSON response',
	'source.steps.*.url.label': 'Step URL',
	'source.steps.*.url.hint':
		'The page to read. {today} and {until} are the window of “Days ahead” (default 30 days); {name} is the first value of a variable of an earlier step.',
	'source.steps.*.url.example': 'https://example.org/list?from={today}&to={until}',
	'source.steps.*.collect.label': 'Variables of the step',
	'source.steps.*.collect.add': 'Add variable',
	'source.steps.*.collect.empty': 'No variables yet.',
	'source.steps.*.collect.error.required': 'Add at least one variable to “Variables of the step”.',
	'source.steps.*.collect.key.label': 'Variable name',
	'source.steps.*.collect.key.hint':
		'Used as {name} in later URLs and in “Repeat for”: letters, digits and “_”. “months” is built in.',
	'source.steps.*.collect.key.example': 'ids',
	'source.steps.*.collect.*.label': 'Variable',
	'source.steps.*.collect.*.selector.label': 'Variable selector',
	'source.steps.*.collect.*.selector.hint':
		'HTML steps: CSS selector, matched against the whole page. Every match is collected.',
	'source.steps.*.collect.*.selector.example': '[data-idents]',
	'source.steps.*.collect.*.attr.label': 'Variable attribute',
	'source.steps.*.collect.*.attr.hint':
		'HTML steps: an attribute instead of the text; relative href and src values are resolved.',
	'source.steps.*.collect.*.attr.example': 'data-idents',
	'source.steps.*.collect.*.path.label': 'Variable path',
	'source.steps.*.collect.*.path.hint': 'JSON steps: dot path; “*” stands for every element of an array.',
	'source.steps.*.collect.*.path.example': 'data.*.id',
	'source.steps.*.collect.*.regex.label': 'Variable regex',
	'source.steps.*.collect.*.regex.hint': 'Narrows each value (Go syntax); a value without a match is dropped.',
	'source.steps.*.collect.*.split.label': 'Variable split',
	'source.steps.*.collect.*.split.hint': 'Splits each value further, e.g. “,” for “a,b,c”.',

	'source.forEach.label': 'Repeat the main request',
	'source.forEach.hint':
		'One request per value of a variable, or per batch of values. The events of all requests are combined; repeats are dropped.',
	'source.forEach.var.label': 'Repeat for',
	'source.forEach.var.hint':
		'A variable collected by a step, or “months”: the months of the “Days ahead” window. Empty: one main request.',
	'source.forEach.var.example': 'ids',
	'source.forEach.param.label': 'Query parameter',
	'source.forEach.param.hint':
		'Adds the values to the URL as this query parameter. Empty: the URL needs {item} (for months: {item} or {year}, {month}, {month2}).',
	'source.forEach.param.example': 'object[]',
	'source.forEach.batch.label': 'Batch size',
	'source.forEach.batch.hint': 'Values per request when a query parameter is set.',
	'source.maxRequests.label': 'Maximum requests',
	'source.maxRequests.hint': 'Cap on the main requests of one run; further values are skipped.',
	'source.requestDelaySeconds.label': 'Seconds between requests',
	'source.requestDelaySeconds.hint':
		'Minimum time between the starts of two requests, e.g. for a Crawl-delay. With it, “Timeout seconds” limits each request.',
};

/** @type {import('../t.js').Texts} */
const types = {
	'source.organizer.label': 'Organizer',
	'source.organizer.hint': 'ical: used when an event has no ORGANIZER. wcs: organiser of every event.',
	'source.organizer.example': 'Beispiel-Bühne',
	'source.locationDefault.label': 'Default location',
	'source.locationDefault.hint': 'Venue for events without one: “Venue, Street 1, 12345 City”.',
	'source.locationDefault.example': 'Beispiel-Bühne, Musterstraße 5, 12345 Musterstadt',
	'source.familyFriendly.label': 'Family-friendly: every event',
	'source.familyFriendly.hint': 'Mark every event of this source as family-friendly.',
	'source.icalUTCAs.label': 'UTC times as',
	'source.icalUTCAs.hint':
		'Only for exporters that mark local times as UTC (…Z) after subtracting a fixed offset, so summer events show an hour late: “+01:00”, or “local” to ignore the Z. Leave empty for correct feeds.',
	'source.icalUTCAs.example': '+01:00',
	'source.icalUTCAs.error.pattern': 'Enter “UTC times as” as an offset such as +01:00, or as local.',
	'source.wcsTypeIds.label': 'WCS type IDs',
	'source.wcsTypeIds.hint':
		'Comma-separated. The content[wcs_type][] values of the admin-ajax.php request in the browser’s Network tab. Without them the plugin’s demo classes come along.',
	'source.wcsTypeIds.example': '27, 28, 29, 30',

	'source.itemsPath.label': 'Items path',
	'source.itemsPath.hint': 'Dot path to the array of events in the response; empty if the response is the array.',
	'source.itemsPath.example': 'data.items',
	'source.nextPath.label': 'Next page path',
	'source.nextPath.hint': 'Dot path to the URL of the next page, for paginated APIs.',
	'source.nextPath.example': 'next_rest_url',
	'source.maxPages.label': 'Max pages',
	'source.maxPages.hint': 'Page limit.',

	'source.itemSelector.label': 'Item selector',
	'source.itemSelector.hint': 'CSS selector of one event container.',
	'source.itemSelector.example': '#events .event',
	'source.sectionSelector.label': 'Section selector',
	'source.sectionSelector.hint':
		'Optional: headings that group the entries after them; their text is the value “section”.',
	'source.sectionSelector.example': 'h3.date',
	'source.extract.label': 'Values from the page',
	'source.extract.hint':
		'Each value is read from every event container and can be used as a path in the field mapping below.',
	'source.extract.add': 'Add value',
	'source.extract.empty': 'No values yet.',
	'source.extract.key.label': 'Value name',
	'source.extract.key.hint': 'The name used as path in the field mapping.',
	'source.extract.key.example': 'title',
	'source.extract.*.label': 'Value',
	'source.extract.*.selector.label': 'Selector',
	'source.extract.*.selector.hint':
		'Relative to the event container; empty = the container itself. Supported: tag, .class, #id, [attr], [attr=value], :first-of-type, :nth-of-type(n), “a b”, “a > b”.',
	'source.extract.*.selector.example': 'h2 a',
	'source.extract.*.attr.label': 'Attribute',
	'source.extract.*.attr.hint': 'An attribute instead of the text; relative URLs are resolved.',
	'source.extract.*.attr.example': 'href',
	'source.extract.*.html.label': 'Inner HTML',
	'source.extract.*.html.hint': 'Keeps the paragraphs of a description.',
	'source.extract.*.all.label': 'All matches',
	'source.extract.*.all.hint': 'Joins every match instead of taking the first.',
	'source.extract.*.skip.label': 'Skip',
	'source.extract.*.skip.hint': 'With all matches: skip the first N.',
	'source.extract.*.regex.label': 'Regex',
	'source.extract.*.regex.hint':
		'Go syntax. The group “value”, otherwise all groups joined, otherwise the whole match.',
	'source.extract.*.regex.example': '(\\d{1,2}:\\d{2})',
};

/** @type {import('../t.js').Texts} */
const filters = {
	'source.daysAhead.label': 'Days ahead',
	'source.daysAhead.hint':
		'Keep only events up to N days ahead. wcs: request window (default 30); ical: recurrences are expanded this far (default 180).',
	'source.daysAhead.example': '60',
	'source.place.label': 'Place',
	'source.place.hint': 'Link every event to this place of places.json (id or ref); for sources with a single venue.',
	'source.place.example': 'beispiel-buehne',
	'source.area.label': 'Area',
	'source.area.hint':
		'Keep only events within this radius around the point. An event counts with its own coordinates, else with those of its place in places.json; events without coordinates are dropped. Applied by the fetch run, not by the test below.',
	'source.area.lat.label': 'Area latitude',
	'source.area.lat.example': '52.5',
	'source.area.lng.label': 'Area longitude',
	'source.area.lng.example': '13.4',
	'source.area.radiusKm.label': 'Area radius km',
	'source.area.radiusKm.example': '2',
	'source.images.label': 'Event images: keep the images the source provides',
	'source.images.hint':
		'iCal IMAGE/ATTACH, mapping “image”. Off by default because licences vary; only https URLs are kept, and the image is linked, never copied.',

	'source.categorySeparator.label': 'Category separator',
	'source.categorySeparator.hint':
		'Splits the source’s category value into several, e.g. “, ” (spaces count). Empty: one category per event.',
	'source.categoryFilter.label': 'Filter by category',
	'source.categoryFilter.deny.label': 'Deny categories',
	'source.categoryFilter.deny.hint':
		'Events with one of them are dropped, unless they also have an allowed one. Matched case-insensitively.',
	'source.categoryFilter.deny.names.label': 'Categories of the source, one per line',
	'source.categoryFilter.deny.none.label': 'Deny events without a category',
	'source.categoryFilter.allow.label': 'Allow categories',
	'source.categoryFilter.allow.hint': 'Takes an event back that “Deny” would drop. One per line.',
	'source.categoryFilter.allow.example': 'Führungen',
	'source.categoryFilter.include.label': 'Include categories',
	'source.categoryFilter.include.hint':
		'Of an event’s categories, only these are kept (it is not dropped). One per line; empty: keep all.',
	'source.categoryFilter.exclude.label': 'Exclude categories',
	'source.categoryFilter.exclude.hint':
		'These categories are removed from the event (it is not dropped). One per line.',
	'source.categoryFilter.exclude.example': 'Kinder',
	'source.categoryAttributes.label': 'Family-friendly categories',
	'source.categoryAttributes.hint':
		'Events that have one of these categories of the source are marked as family-friendly.',
	'source.categoryAttributes.names.label': 'Categories of the source that are family-friendly, one per line',
	'source.categoryAttributes.*.label': 'Attributes',
	'source.categoryAttributes.*.familyFriendly.label': 'Family-friendly',
	'source.categories.label': 'Allowed categories (deprecated)',
	'source.categories.hint':
		'Deprecated: the core logs a warning. Use the category filter above instead. Comma-separated allowlist, applied after the category map.',

	'source.categoryMap.label': 'Translations',
	'source.categoryMap.add': 'Add translation',
	'source.categoryMap.empty': 'No translations yet.',
	'source.categoryMap.key.label': 'Source category',
	'source.categoryMap.key.hint': 'The source’s category name; matched case-insensitively.',
	'source.categoryMap.key.example': 'Konzert',
	'source.categoryMap.*.label': 'Instance category',
	'source.categoryMap.*.hint': 'One of the instance’s categories.',
	'source.categoryMap.*.example': 'Kultur',

	'source.categoryRules.label': 'Rules',
	'source.categoryRules.add': 'Add category rule',
	'source.categoryRules.empty': 'No rules yet.',
	'source.categoryRules.*.field.label': 'Match field',
	'source.categoryRules.*.regex.label': 'Match pattern',
	'source.categoryRules.*.regex.hint':
		'Go syntax; (?i) makes it case-insensitive, \\b marks a word boundary (“Aufführung” is not a “Führung”).',
	'source.categoryRules.*.regex.example': '(?i)workshop|bastel',
	'source.categoryRules.*.category.label': 'New category',
	'source.categoryRules.*.category.hint': 'One of the instance’s categories.',
	'source.categoryRules.*.category.example': 'Mitmachen',

	'source.include.label': 'Include',
	'source.include.hint': 'Keep only events where at least one of these rules matches.',
	'source.include.add': 'Add include rule',
	'source.exclude.label': 'Exclude',
	'source.exclude.hint': 'Drop events where any of these rules matches.',
	'source.exclude.add': 'Add exclude rule',
	'source.match.empty': 'No rules yet.',
	'source.match.*.field.label': 'Field',
	'source.match.*.regex.label': 'Pattern',
	'source.match.*.regex.hint': 'Go syntax; (?i) makes it case-insensitive.',
	'source.match.*.regex.example': '(?i)musterstadt|12345',
};

/** @type {import('../t.js').Texts} */
export const source = {
	...sections,

	'source.preset.label': 'Preset',
	'source.preset.none': 'No preset: configure the source yourself',
	'source.preset.unknown':
		'This version of the config UI doesn’t know the preset “{name}”. Its parameters are kept as they are.',
	'source.preset.kept': 'Kept from the loaded file as overrides of the preset: {keys}.',
	'source.params.label': 'Preset values',

	'source.type.label': 'Type',
	'source.type.choice.ical': 'iCalendar export .ics',
	'source.type.choice.rss': 'RSS feed',
	'source.type.choice.json': 'JSON API',
	'source.type.choice.html': 'HTML page',
	'source.type.choice.wcs': 'WordPress Weekly Class Schedule',
	'source.type.choice.openlitfass': 'Another openLitfass instance',
	'source.url.label': 'URL',
	'source.url.hint': 'The feed, API or page to fetch; for wcs and openlitfass the site’s base URL.',
	'source.url.example': 'https://example.org/events.ics',

	'source.ignoreRobots.label': 'Ignore robots: fetch even if robots.txt disallows it',
	'source.ignoreRobots.hint':
		'Only with the publisher’s permission. Off by default; openLitfass checks robots.txt before every request.',
	'source.ignoreTdm.label': 'Ignore TDM: fetch even if the site reserves text and data mining',
	'source.ignoreTdm.hint':
		'Only with the publisher’s permission (TDMRep /.well-known/tdmrep.json, tdm-reservation header or meta tag).',
	'source.ignoreNoindex.label': 'Ignore noindex: keep events even if the page says noindex',
	'source.ignoreNoindex.hint':
		'Only with the publisher’s permission; also for none and noarchive (X-Robots-Tag header, robots meta tag).',
	'source.permission.label': 'Permission',
	'source.permission.hint':
		'Why this source may be used: a licence, or who allowed what and when. Fill it in whenever you tick an Ignore box. openLitfass does not read it.',
	'source.permission.example': 'E-Mail von Erika Muster (Kulturhaus), 2026-12-01: Abruf trotz robots.txt erlaubt',
	'source.authEnv.label': 'Credentials variable',
	'source.authEnv.hint':
		'Only the NAME of the environment variable that holds the credentials the publisher granted (OL_AUTH_ followed by A–Z, 0–9, _). Never the password or token itself: source files are public. https URLs only; the test mode below cannot use credentials.',
	'source.authEnv.example': 'OL_AUTH_VERANSTALTER',

	'source.label.label': 'Label',
	'source.label.hint': 'Display name, shown as “Quelle: …” and on the About page.',
	'source.label.example': 'Beispiel-Bühne',
	'source.homepage.label': 'Homepage',
	'source.homepage.hint': 'The organiser’s website, linked in the list of sources.',
	'source.homepage.example': 'https://example.org',
	'source.name.label': 'Source name',
	'source.name.hint':
		'Stable identifier in logs, metrics and events.json. Without one it is the file name; usually leave it empty.',
	'source.priority.label': 'Priority',
	'source.priority.hint':
		'Which version wins when sources overlap: the venue’s own source higher (e.g. 10) than an aggregator (0 or negative).',
	'source.disabled.label': 'Source disabled',
	'source.disabled.hint': 'Skip the source without deleting the file.',

	'source.timeoutSeconds.label': 'Timeout seconds',
	'source.timeoutSeconds.hint': 'Time limit for fetching this source, for pages that render slowly; at most 180.',

	'source.hours.label': 'Opening hours',
	'source.hours.hint':
		'The venue’s opening hours in OpenStreetMap opening_hours syntax, the same as on the Places page: weekdays (Mo-Fr, Sa,Su, PH), times (09:00-18:00), seasons (Apr-Sep …) and exceptions (Dec 24-26 off), rules separated by “;”. Used for events over several days where neither the event nor its place has hours. An invalid value makes the source fail; PH needs the day list of the public holidays in places.json.',
	'source.hours.example': 'Tu-Su 11:00-18:00; PH off',

	...requests,
	...types,
	...sourceMapping,
	...filters,

	'source.file_name.label': 'File name',
	'source.file_name.hint':
		'Without .json. The file name is the source name unless “Source name” is set; keep it stable.',
	'source.file_name.error.required': 'Enter “File name”.',
	'source.file_name.error.pattern': 'Enter a “File name” of letters, digits, “-”, “_” and “.” only.',
};
