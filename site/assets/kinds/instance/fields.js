/* openLitfass config: instance.json: the fields the form has, by JSON key.
   No DOM. */
import * as CORE from '../../corecheck.js';

const SITE_FIELDS = [
	{ name: 'name', key: 'name', placeholder: 'weissens.ee', hint: 'Short name; the wordmark in the header. Required.' },
	{
		name: 'title',
		key: 'title',
		placeholder: 'weissens.ee – Events in Weißensee',
		hint: 'The page <title>. Default: the name.',
	},
	{
		name: 'description',
		key: 'description',
		placeholder: 'Der Event-Kalender für Berlin-Weißensee.',
		hint: 'Meta description and link previews.',
	},
	{
		name: 'base_url',
		key: 'baseUrl',
		placeholder: 'https://weissens.ee',
		hint: 'Public address of the site; needed for the sitemap and canonical URLs.',
	},
	{
		name: 'user-agent_contact',
		key: 'userAgentContact',
		placeholder: 'mailto:betrieb@example.org',
		hint: 'A URL or mailto: address added to the User-Agent of every source request, so that site operators can see which instance is fetching and reach you. Filled in with the base URL; change it if you like. Left out of the file while it equals the base URL, because the core falls back to it. Can be overridden on the server with OL_USER_AGENT_CONTACT.',
	},
	{
		name: 'time_zone',
		key: 'timezone',
		placeholder: 'Europe/Berlin',
		datalist: 'cfg-timezones',
		hint: 'IANA time zone of all event times. Default: Europe/Berlin.',
	},
	{
		name: 'language',
		key: 'language',
		placeholder: 'en',
		hint: 'Language of the content and default interface language: a tag such as en, de or de-AT. The addresses of the default language (events/ or termine/) follow it. Default: en. Can be overridden on the server with OL_LANGUAGE.',
	},
	{
		name: 'further_languages',
		key: 'languages',
		type: 'choices',
		hint: 'Further interface languages, in addition to the one above: de (German), en (British English). Each gets its own pages under /de/ or /en/. Can be overridden on the server with OL_LANGUAGES.',
	},
	{
		name: 'theme_colour',
		key: 'themeColor',
		placeholder: '#17383D',
		hint: 'Browser theme colour, PWA colours and favicon background.',
	},
	{
		name: 'short_name',
		key: 'shortName',
		placeholder: 'weissens.ee',
		hint: 'Name below the app icon when installed, about 12 characters. Default: the name.',
	},
	{ name: 'about', key: 'about', hint: 'Text of the About page; plain text, blank lines separate paragraphs.' },
	{
		name: 'imprint_url',
		key: 'imprintUrl',
		placeholder: 'impressum.html',
		hint: 'Legal notice: absolute URL or a page in site/.',
	},
	{
		name: 'privacy_url',
		key: 'privacyUrl',
		placeholder: 'datenschutz.html',
		hint: 'Privacy policy: absolute URL or a page in site/.',
	},
	{
		name: 'submit_url',
		key: 'submitUrl',
		placeholder: 'mailto:termine@example.org',
		hint: 'Where people report a missing event: a form or a mailto: link.',
	},
	{
		name: 'issues_url',
		key: 'issuesUrl',
		placeholder: 'https://github.com/owner/instance/issues',
		hint: 'The instance’s own issue tracker for wrong events, sources or places.',
	},
	{
		name: 'show_version',
		key: 'showVersion',
		type: 'bool',
		hint: 'Shows “openLitfass <version>” in the footer of the app and the static pages. Off by default: a public version number also tells everyone when the instance is out of date.',
	},
	{
		name: 'static_pages',
		key: 'staticPages',
		type: 'bool',
		hint: 'Renders termine/ (a page per event and a list of all events) and pre-renders today’s events into the start page, for search engines, link previews and visitors without JavaScript. Off by default. Can be overridden on the server with OL_STATIC_PAGES.',
	},
	{
		name: 'sitemap',
		key: 'sitemap',
		type: 'bool',
		hint: 'Writes sitemap.xml and robots.txt; needs the base URL. Off by default. Can be overridden on the server with OL_SITEMAP_GENERATOR.',
	},
	{
		name: 'embed',
		key: 'embed',
		type: 'bool',
		hint: 'Writes embed.html, a list of the next 60 days of events that other websites can show in an iframe, filtered by category or place in its URL. It loads no custom script and stores nothing. Off by default. Can be overridden on the server with OL_EMBED.',
	},
	{
		name: 'fuzzy_merge',
		key: 'fuzzyMerge',
		type: 'bool',
		hint: 'Also merges events from different sources at the same date and start time whose titles are worded differently (“Sweeney Todd” and “Sweeney Todd: Kaisersaal-Spezial”). Off by default and then left out of the file: the exact match never merges two different events by mistake. Earlier links to a merged-away event keep working.',
	},
	{
		name: 'fetch_interval',
		key: 'fetchIntervalMinutes',
		type: 'int',
		attrs: { min: '0' },
		placeholder: '360',
		hint: 'Minutes between two fetches of all sources while serve runs. 0: only serve, never fetch. Empty: the default, 360 (6 hours). Can be overridden on the server with OL_FETCH_INTERVAL.',
	},
	{
		name: 'fetch_timeout',
		key: 'fetchTimeoutMinutes',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '5',
		hint: 'Time limit of one fetch run in minutes. Empty: the default, 5. Can be overridden on the server with OL_FETCH_TIMEOUT.',
	},
	{
		name: 'max_events_per_source',
		key: 'maxEventsPerSource',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '5000',
		hint: 'Most events one source may contribute to a fetch run. A source with more keeps the events with the earliest dates; one that delivers more than ten times as many items fails. Applies to every source of the instance and rarely needs changing. Empty: the default, 5000. Can be overridden on the server with OL_MAX_EVENTS_PER_SOURCE.',
	},
	{
		name: 'max_connections',
		key: 'maxConnections',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '256',
		hint: 'Most connections serve holds open on the site’s port at a time; further visitors wait until one is free. Only matters for serve. Behind a reverse proxy, set it at least as high as the proxy’s connection pool. Empty: the default, 256. Can be overridden on the server with OL_MAX_CONNECTIONS.',
	},
	{
		name: 'max_connections_per_client',
		key: 'maxConnectionsPerClient',
		type: 'int',
		attrs: { min: '0' },
		placeholder: '16',
		hint: 'Most connections one public client address may hold while the site’s port is crowded (nearly all of max connections in use); further ones get a 503 at once instead of waiting in front of other visitors. Loopback, private and link-local addresses are exempt, so a reverse proxy in the same network is not limited. Set 0 behind Cloudflare, another CDN or a proxy on another host: there all visitors share a few public addresses and would be turned away when the site is busiest. Only matters for serve. Empty: the default, 16. Can be overridden on the server with OL_MAX_CONNECTIONS_PER_CLIENT.',
	},
	{
		name: 'http_cache',
		key: 'httpCache',
		type: 'boolon',
		hint: 'Keeps source responses in cache/http/ and asks the source only for changes (If-None-Match, If-Modified-Since). On by default and then left out of the file. Can be overridden on the server with OL_HTTP_CACHE.',
	},
	{
		name: 'http_cache_max_mb',
		key: 'httpCacheMaxMB',
		type: 'int',
		attrs: { min: '1' },
		placeholder: '256',
		hint: 'Size limit of cache/http/ in MiB. After every fetch run the entries used longest ago are deleted until the cache fits. Empty: the default, 256. Can be overridden on the server with OL_HTTP_CACHE_MAX_MB.',
	},
	{
		name: 'allow_private_addresses',
		key: 'allowPrivateAddresses',
		type: 'bool',
		hint: 'Warning: lets sources connect to loopback, private and link-local addresses (127.0.0.1, 10.x, 192.168.x, 169.254.x, …), so a redirect or a link in a publisher’s feed can reach internal services. Applies to all sources of the instance; only needed for sources in your own network, and only when you trust every source. Off by default and then left out of the file. Can be overridden on the server with OL_ALLOW_PRIVATE_ADDRESSES.',
	},
	{
		name: 'public_healthz',
		key: 'publicHealthz',
		type: 'boolon',
		hint: 'serve answers /healthz on the site’s port with {"serving":true} or false. Turn it off if nothing outside the container checks the site there; the image’s own health check uses a port of its own and keeps working. On by default and then left out of the file. Can be overridden on the server with OL_PUBLIC_HEALTHZ.',
	},
	{
		name: 'metrics',
		key: 'metrics',
		type: 'boolon',
		hint: 'Prometheus metrics at /metrics on the metrics port. That port exists only when OL_METRICS_ADDR is set on the server. On by default and then left out of the file. Can be overridden on the server with OL_METRICS.',
	},
	{
		name: 'detailed_status',
		key: 'detailedStatus',
		type: 'boolon',
		hint: 'The detailed /healthz (last fetch, errors, failed sources) on the metrics port, which exists only when OL_METRICS_ADDR is set on the server. With metrics off as well, serve does not open that port. On by default and then left out of the file. Can be overridden on the server with OL_DETAILED_STATUS.',
	},
];

/* The limits of serve's site port and its shutdown delay (core settings,
   openlitfass#226, #343). The
   bounds are the core's: tests/instance/limits.json is checked against
   the core in the parity tests. */
const SERVE_LIMITS = [
	{
		name: 'header_timeout_seconds',
		key: 'headerTimeoutSeconds',
		label: 'Header timeout',
		env: 'OL_HEADER_TIMEOUT',
		min: 1,
		max: 86400,
		def: 10,
		what: 'Seconds a client has to send the request line and headers.',
	},
	{
		name: 'body_timeout_seconds',
		key: 'bodyTimeoutSeconds',
		label: 'Body timeout',
		env: 'OL_BODY_TIMEOUT',
		min: 1,
		max: 86400,
		def: 10,
		what: 'Seconds a client has to deliver a request body. The site takes no uploads, so this only ends requests that announce a body and do not send it.',
	},
	{
		name: 'idle_timeout_seconds',
		key: 'idleTimeoutSeconds',
		label: 'Idle timeout',
		env: 'OL_IDLE_TIMEOUT',
		min: 1,
		max: 86400,
		def: 180,
		what: 'Seconds a keep-alive connection may wait for its next request. Keep it above the idle timeout of your reverse proxy (usually 60 to 120 seconds).',
	},
	{
		name: 'stall_timeout_seconds',
		key: 'stallTimeoutSeconds',
		label: 'Stall timeout',
		env: 'OL_STALL_TIMEOUT',
		min: 1,
		max: 86400,
		def: 30,
		what: 'Seconds one write to a client may take; a client that stops reading is cut off after this time.',
	},
	{
		name: 'crowded_stall_timeout_seconds',
		key: 'crowdedStallTimeoutSeconds',
		label: 'Crowded stall timeout',
		env: 'OL_CROWDED_STALL_TIMEOUT',
		min: 1,
		max: 86400,
		def: 5,
		what: 'The stall timeout in seconds while the site’s port is crowded, so slots held by clients that do not read are free again sooner.',
	},
	{
		name: 'min_rate_grace_seconds',
		key: 'minRateGraceSeconds',
		label: 'Minimum rate grace',
		env: 'OL_MIN_RATE_GRACE',
		min: 1,
		max: 86400,
		def: 60,
		what: 'Seconds before the minimum rate applies to a response.',
	},
	{
		name: 'min_rate_bytes_per_second',
		key: 'minRateBytesPerSecond',
		label: 'Minimum rate',
		env: 'OL_MIN_RATE',
		min: 1,
		max: 1073741824,
		def: 8192,
		what: 'Bytes per second a response must average after the grace period; a slower client loses its download.',
	},
	{
		name: 'max_header_bytes',
		key: 'maxHeaderBytes',
		label: 'Max header bytes',
		env: 'OL_MAX_HEADER_BYTES',
		min: 1024,
		max: 16777216,
		def: 65536,
		what: 'Size limit of the request line and headers in bytes.',
	},
	{
		name: 'shutdown_delay_seconds',
		key: 'shutdownDelaySeconds',
		label: 'Shutdown delay',
		env: 'OL_SHUTDOWN_DELAY',
		min: 0,
		max: 60,
		def: 0,
		what: 'Seconds the site keeps serving after a stop signal while /healthz already answers 503, so that a load balancer can take serve out first. About the probe interval times the failure threshold plus one or two seconds; the delay and up to 8 seconds for open requests must fit into the stop timeout of the container (docker stop: 10 seconds).',
	},
];
/* The languages the core ships interface texts for and the shape of a
   language tag, from assets/corecheck.js; tests/instance/languages.json
   is checked against the core in the parity tests. */
const INTERFACE_LANGUAGES = CORE.languages.shipped;
const DEFAULT_LANGUAGE = CORE.languages.default;
const LANGUAGE_TAG = CORE.languages.tag;
const languages = { shipped: INTERFACE_LANGUAGES, default: DEFAULT_LANGUAGE };

const LOG_CLIENT_IP = ['truncated', 'full', 'off'];
const LOG_FORMATS = ['text', 'json'];
const LOG_LEVELS = ['debug', 'info', 'warn', 'error'];
const logChoices = { logFormat: LOG_FORMATS, logLevel: LOG_LEVELS };

const INSTANCE = SITE_FIELDS.concat(
	...SERVE_LIMITS.map((l) => ({
		name: l.name,
		key: l.key,
		type: 'int',
		attrs: { min: String(l.min), max: String(l.max) },
		placeholder: String(l.def),
		hint:
			l.what +
			' Only matters for serve. Empty: the default, ' +
			l.def +
			'. Can be overridden on the server with ' +
			l.env +
			'.',
	})),
	{
		name: 'log_client_addresses',
		key: 'logClientIp',
		hint: 'How serve writes client addresses to its log: truncated (the network, IPv4 /24 or IPv6 /48; the default and then left out of the file), full, or off (the log line gives only the count). Can be overridden on the server with OL_LOG_CLIENT_IP.',
	},
	{
		name: 'log_format',
		key: 'logFormat',
		hint: 'How fetch, build-site and serve write their log to stderr: text (key=value lines; the default and then left out of the file) or json (one JSON object per line, for a log collector). Can be overridden on the server with OL_LOG_FORMAT.',
	},
	{
		name: 'log_level',
		key: 'logLevel',
		hint: 'The least important lines that are logged: debug (also details such as page counts), info (progress; the default and then left out of the file), warn (likely misconfiguration, ignored or cut input) or error (failed sources, runs and builds, broken files). Can be overridden on the server with OL_LOG_LEVEL.',
	},
);

/* the groups of fields of this kind of file, for assets/kinds/forms.js */
const forms = [{ page: 'instance', descs: INSTANCE }];

export {
	DEFAULT_LANGUAGE,
	forms,
	INSTANCE,
	INTERFACE_LANGUAGES,
	LANGUAGE_TAG,
	LOG_CLIENT_IP,
	LOG_FORMATS,
	LOG_LEVELS,
	languages,
	logChoices,
	SERVE_LIMITS,
};
