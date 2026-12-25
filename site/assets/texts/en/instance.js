/* English texts of the form for instance.json, keyed by JSON path; see
   docs/schema.md. */

/** @type {import('../t.js').Texts} */
export const instance = {
	'instance.section.texts.title': 'Name and texts',
	'instance.section.texts.empty': 'What the site is called and what it is about',
	'instance.section.address.title': 'Address and language',
	'instance.section.address.empty': 'Where the site is, its time zone, language and colour',
	'instance.section.links.title': 'Links',
	'instance.section.links.empty': 'Legal notice, privacy policy and where to report something',
	'instance.section.output.title': 'Extra output',
	'instance.section.output.empty': 'Static pages, sitemap and an event list for other websites',
	'instance.section.fetching.title': 'Fetching sources',
	'instance.section.fetching.empty': 'How often sources are fetched, their limits and the HTTP cache',
	'instance.section.server.title': 'Server',
	'instance.section.server.empty': 'Limits of serve and client addresses in its log',
	'instance.section.monitoring.title': 'Monitoring and logs',
	'instance.section.monitoring.empty': 'Health check, metrics and the log',

	'instance.name.label': 'Name',
	'instance.name.hint': 'Short name; the wordmark in the header.',
	'instance.name.example': 'kiez.example',
	'instance.title.label': 'Title',
	'instance.title.hint': 'The page <title>. Default: the name.',
	'instance.title.example': 'kiez.example – Events in the neighbourhood',
	'instance.shortName.label': 'Short name',
	'instance.shortName.hint': 'Name below the app icon when installed, about 12 characters. Default: the name.',
	'instance.description.label': 'Description',
	'instance.description.hint': 'Meta description and link previews.',
	'instance.description.example': 'The event calendar for the neighbourhood.',
	'instance.about.label': 'About',
	'instance.about.hint': 'Text of the About page; plain text, blank lines separate paragraphs.',

	'instance.baseUrl.label': 'Base URL',
	'instance.baseUrl.hint': 'Public address of the site; needed for the sitemap and canonical URLs.',
	'instance.baseUrl.example': 'https://kiez.example',
	'instance.timezone.label': 'Time zone',
	'instance.timezone.hint': 'IANA time zone of all event times.',
	'instance.language.label': 'Language',
	'instance.language.hint':
		'Language of the content and default interface language: a tag such as en, de or de-AT. The addresses of the default language (events/ or termine/) follow it.',
	'instance.language.error.pattern': 'Enter “Language” as a language tag such as en, de or de-AT.',
	'instance.languages.label': 'Further languages',
	'instance.languages.hint':
		'Further interface languages, in addition to the one above: de (German), en (British English). Each gets its own pages under /de/ or /en/.',
	'instance.themeColor.label': 'Theme colour',
	'instance.themeColor.hint': 'Browser theme colour, PWA colours and favicon background.',
	'instance.themeColor.example': '#2F3E4E',
	'instance.themeColor.error.pattern': 'Enter “Theme colour” as a hex colour such as #2F3E4E.',

	'instance.imprintUrl.label': 'Imprint URL',
	'instance.imprintUrl.hint': 'Legal notice: absolute URL or a page in site/.',
	'instance.imprintUrl.example': 'impressum.html',
	'instance.privacyUrl.label': 'Privacy URL',
	'instance.privacyUrl.hint': 'Privacy policy: absolute URL or a page in site/.',
	'instance.privacyUrl.example': 'datenschutz.html',
	'instance.submitUrl.label': 'Submit URL',
	'instance.submitUrl.hint': 'Where people report a missing event: a form or a mailto: link.',
	'instance.submitUrl.example': 'mailto:termine@kiez.example',
	'instance.issuesUrl.label': 'Issues URL',
	'instance.issuesUrl.hint': 'The instance’s own issue tracker for wrong events, sources or places.',
	'instance.issuesUrl.example': 'https://github.com/owner/instance/issues',
	'instance.showVersion.label': 'Show version',
	'instance.showVersion.hint':
		'Shows “openLitfass <version>” in the footer of the app and the static pages. A public version number also tells everyone when the instance is out of date.',

	'instance.staticPages.label': 'Static pages',
	'instance.staticPages.hint':
		'Renders termine/ (a page per event and a list of all events) and pre-renders today’s events into the start page, for search engines, link previews and visitors without JavaScript.',
	'instance.sitemap.label': 'Sitemap',
	'instance.sitemap.hint': 'Writes sitemap.xml and robots.txt; needs the base URL.',
	'instance.embed.label': 'Embed',
	'instance.embed.hint':
		'Writes embed.html, a list of the next 60 days of events that other websites can show in an iframe, filtered by category or place in its URL. It loads no custom script and stores nothing.',

	'instance.userAgentContact.label': 'User-Agent contact',
	'instance.userAgentContact.hint':
		'A URL or mailto: address, such as mailto:betrieb@kiez.example, added to the User-Agent of every source request, so that site operators can see which instance is fetching and reach you. Filled in with the base URL; change it if you like. Left out of the file while it equals the base URL, because the core falls back to it.',
	'instance.fetchIntervalMinutes.label': 'Fetch interval',
	'instance.fetchIntervalMinutes.hint':
		'Minutes between two fetches of all sources while serve runs. 0: only serve, never fetch.',
	'instance.fetchTimeoutMinutes.label': 'Fetch timeout',
	'instance.fetchTimeoutMinutes.hint': 'Time limit of one fetch run in minutes.',
	'instance.maxEventsPerSource.label': 'Max events per source',
	'instance.maxEventsPerSource.hint':
		'Most events one source may contribute to a fetch run. A source with more keeps the events with the earliest dates; one that delivers more than ten times as many items fails. Applies to every source of the instance and rarely needs changing.',
	'instance.httpCache.label': 'HTTP cache',
	'instance.httpCache.hint':
		'Keeps source responses in cache/http/ and asks the source only for changes (If-None-Match, If-Modified-Since).',
	'instance.httpCacheMaxMB.label': 'HTTP cache max MB',
	'instance.httpCacheMaxMB.hint':
		'Size limit of cache/http/ in MiB. After every fetch run the entries used longest ago are deleted until the cache fits.',
	'instance.allowPrivateAddresses.label': 'Allow private addresses',
	'instance.allowPrivateAddresses.hint':
		'Warning: lets sources connect to loopback, private and link-local addresses (127.0.0.1, 10.x, 192.168.x, 169.254.x, …), so a redirect or a link in a publisher’s feed can reach internal services. Applies to all sources of the instance; only needed for sources in your own network, and only when you trust every source.',
	'instance.fuzzyMerge.label': 'Fuzzy merge',
	'instance.fuzzyMerge.hint':
		'Also merges events from different sources at the same date and start time whose titles are worded differently (“Sweeney Todd” and “Sweeney Todd: Kaisersaal-Spezial”). Without it, the exact match never merges two different events by mistake. Earlier links to a merged-away event keep working.',

	'instance.maxConnections.label': 'Max connections',
	'instance.maxConnections.hint':
		'Most connections serve holds open on the site’s port at a time; further visitors wait until one is free. Only matters for serve. Behind a reverse proxy, set it at least as high as the proxy’s connection pool.',
	'instance.maxConnectionsPerClient.label': 'Max connections per client',
	'instance.maxConnectionsPerClient.hint':
		'Most connections one public client address may hold while the site’s port is crowded (nearly all of max connections in use); further ones get a 503 at once instead of waiting in front of other visitors. Loopback, private and link-local addresses are exempt, so a reverse proxy in the same network is not limited. Set 0 behind Cloudflare, another CDN or a proxy on another host: there all visitors share a few public addresses and would be turned away when the site is busiest. Only matters for serve.',
	'instance.headerTimeoutSeconds.label': 'Header timeout seconds',
	'instance.headerTimeoutSeconds.hint':
		'Seconds a client has to send the request line and headers. Only matters for serve.',
	'instance.bodyTimeoutSeconds.label': 'Body timeout seconds',
	'instance.bodyTimeoutSeconds.hint':
		'Seconds a client has to deliver a request body. The site takes no uploads, so this only ends requests that announce a body and do not send it. Only matters for serve.',
	'instance.idleTimeoutSeconds.label': 'Idle timeout seconds',
	'instance.idleTimeoutSeconds.hint':
		'Seconds a keep-alive connection may wait for its next request. Keep it above the idle timeout of your reverse proxy (usually 60 to 120 seconds). Only matters for serve.',
	'instance.stallTimeoutSeconds.label': 'Stall timeout seconds',
	'instance.stallTimeoutSeconds.hint':
		'Seconds one write to a client may take; a client that stops reading is cut off after this time. Only matters for serve.',
	'instance.crowdedStallTimeoutSeconds.label': 'Crowded stall timeout seconds',
	'instance.crowdedStallTimeoutSeconds.hint':
		'The stall timeout in seconds while the site’s port is crowded, so slots held by clients that do not read are free again sooner. Only matters for serve.',
	'instance.minRateGraceSeconds.label': 'Min rate grace seconds',
	'instance.minRateGraceSeconds.hint': 'Seconds before the minimum rate applies to a response. Only matters for serve.',
	'instance.minRateBytesPerSecond.label': 'Min rate bytes per second',
	'instance.minRateBytesPerSecond.hint':
		'Bytes per second a response must average after the grace period; a slower client loses its download. Only matters for serve.',
	'instance.maxHeaderBytes.label': 'Max header bytes',
	'instance.maxHeaderBytes.hint': 'Size limit of the request line and headers in bytes. Only matters for serve.',
	'instance.shutdownDelaySeconds.label': 'Shutdown delay seconds',
	'instance.shutdownDelaySeconds.hint':
		'Seconds the site keeps serving after a stop signal while /healthz already answers 503, so that a load balancer can take serve out first. About the probe interval times the failure threshold plus one or two seconds; the delay and up to 8 seconds for open requests must fit into the stop timeout of the container (docker stop: 10 seconds). Only matters for serve.',
	'instance.logClientIp.label': 'Log client addresses',
	'instance.logClientIp.hint':
		'How serve writes client addresses to its log: truncated (the network, IPv4 /24 or IPv6 /48), full, or off (the log line gives only the count).',
	'instance.logClientIp.choice.truncated': 'Truncated: the network only (IPv4 /24 or IPv6 /48)',
	'instance.logClientIp.choice.full': 'Full addresses',
	'instance.logClientIp.choice.off': 'Off: only the count',

	'instance.publicHealthz.label': 'Public healthz',
	'instance.publicHealthz.hint':
		'serve answers /healthz on the site’s port with {"serving":true} or false. Turn it off if nothing outside the container checks the site there; the image’s own health check uses a port of its own and keeps working.',
	'instance.metrics.label': 'Metrics',
	'instance.metrics.hint':
		'Prometheus metrics at /metrics on the metrics port. That port exists only when OL_METRICS_ADDR is set on the server.',
	'instance.detailedStatus.label': 'Detailed status',
	'instance.detailedStatus.hint':
		'The detailed /healthz (last fetch, errors, failed sources) on the metrics port, which exists only when OL_METRICS_ADDR is set on the server. With metrics off as well, serve does not open that port.',
	'instance.logFormat.label': 'Log format',
	'instance.logFormat.hint':
		'How fetch, build-site and serve write their log to stderr: text (key=value lines) or json (one JSON object per line, for a log collector).',
	'instance.logFormat.choice.text': 'Text: key=value lines',
	'instance.logFormat.choice.json': 'JSON: one object per line',
	'instance.logLevel.label': 'Log level',
	'instance.logLevel.hint':
		'The least important lines that are logged: debug (also details such as page counts), info (progress), warn (likely misconfiguration, ignored or cut input) or error (failed sources, runs and builds, broken files).',
	'instance.logLevel.choice.debug': 'Debug: also details',
	'instance.logLevel.choice.info': 'Info: progress',
	'instance.logLevel.choice.warn': 'Warn: problems only',
	'instance.logLevel.choice.error': 'Error: failures only',
};
