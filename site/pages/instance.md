# Name and settings

File `instance.json`

The instance's name, texts, time zone and links. Save the file as
`instance.json` in the instance directory; `serve` reads it at start-up, so
restart it after a change. The field `schemaVersion` (the openLitfass
version whose format the instance follows) is filled in for you. Details:
[instance.json](https://docs.openlitfass.org/?page=configuration#instancejson).

<div data-cfg-import></div>

## Name and texts

:::form
Name* = ___
Title = ___
Short name = ___
Description = [___]:2
About = [___]:6
:::

## Address, region and colour

:::form
Base URL = ___:url
User-Agent contact = ___
Time zone = ___
Language = ___
Further languages = [] de [] en
Theme colour = ___
:::

**Language** is the language of your content (event texts, name, About) and
the default interface language; without it the core uses `en`, so a German
site needs `de`. **Further languages** only add the interface (menus, labels,
dates, static pages) in other languages; events and your texts are not
translated. Addresses follow the default language: with `de` the pages are
under `/termine/…` and `/orte/…`, and English as a further language is under
`/en/events/…` and `/en/places/…`; with `en` it is the other way round
(`/events/…`, `/de/termine/…`). Data and feeds exist once.

## Links

:::form
Imprint URL = ___
Privacy URL = ___
Submit URL = ___
Issues URL = ___:url
Show version = [] show “openLitfass” and the version in the footer
:::

## Static pages and sitemap

:::form
Static pages = [] a page per event and a pre-rendered start page
Sitemap = [] write sitemap.xml and robots.txt
:::

## Embedding

:::form
Embed = [] write embed.html, an event list for iframes on other websites
:::

Filters and the look are chosen by the embedding site in the URL. Details:
[Embedding the calendar](https://docs.openlitfass.org/?page=embed).

## Merging events from several sources

:::form
Fuzzy merge = [] also merge events whose titles are worded differently
:::

When the venue and an aggregator list the same event, openLitfass always
merges events with the same date, start time and title. With the fuzzy
merge it also merges differently worded titles at the same date and start
time, such as "Sweeney Todd" and "Sweeney Todd: Kaisersaal-Spezial". It is
off by default, because two events that only look alike could be merged.
Earlier links to a merged-away event keep working. Details:
[Differently worded titles](https://docs.openlitfass.org/?page=sources#differently-worded-titles).

## Fetching sources

:::form
Fetch interval = ___:number
Fetch timeout = ___:number
Max events per source = ___:number
Max connections = ___:number
Max connections per client = ___:number
HTTP cache = [x] keep responses and fetch only changes
HTTP cache max MB = ___:number
Allow private addresses = [] let sources reach loopback, private and link-local addresses
:::

Turn the HTTP cache off only if a source misbehaves with conditional
requests. Its size limit, 256 MiB by default, rarely needs changing.
Details:
[HTTP cache](https://docs.openlitfass.org/?page=sources#http-cache).

Allow private addresses only if a source is in your own network (an
intranet calendar, a service in the same Compose project). It applies to
all sources of the instance: while it is on, a redirect or a link in a
publisher's feed can reach internal services too. Details:
[Private and internal addresses](https://docs.openlitfass.org/?page=sources#private-and-internal-addresses).

The limit of events per source rarely needs changing. The connection limit
only matters for `serve`; behind a reverse proxy, set it at least as high
as the proxy's connection pool. Details:
[Limits per source](https://docs.openlitfass.org/?page=sources#limits-per-source),
[Connection limit](https://docs.openlitfass.org/?page=setup#connection-limit).

## Serving

:::form
Header timeout seconds = ___:number
Body timeout seconds = ___:number
Idle timeout seconds = ___:number
Stall timeout seconds = ___:number
Crowded stall timeout seconds = ___:number
Min rate grace seconds = ___:number
Min rate bytes per second = ___:number
Max header bytes = ___:number
Shutdown delay seconds = ___:number
Log client addresses = {(truncated -> Truncated: the network only (IPv4 /24 or IPv6 /48)), full -> Full addresses, off -> Off: only the count}
:::

These limits only matter for `serve`; the defaults suit most instances. They
bound how long a connection may take for each part of a request and
response, so that slow or silent clients free their place in the
connection limit above. The shutdown delay keeps the site serving for a while
after a stop signal, for a load balancer in front
([Shutdown](https://docs.openlitfass.org/?page=monitoring#shutdown)).
`serve` is meant to run behind a reverse proxy or
CDN, not directly on the internet. Details:
[Limits of serve](https://docs.openlitfass.org/?page=configuration#limits-of-serve),
[Run behind a reverse proxy](https://docs.openlitfass.org/?page=setup#run-behind-a-reverse-proxy).

## Monitoring

:::form
Public healthz = [x] answer /healthz on the site's port
Metrics = [x] serve /metrics on the metrics port
Detailed status = [x] serve the detailed /healthz on the metrics port
Log format = {(text -> Text: key=value lines), json -> JSON: one object per line}
Log level = {debug -> Debug: also details, (info -> Info: progress), warn -> Warn: problems only, error -> Error: failures only}
:::

The endpoints only matter for `serve`; log format and level apply to
`fetch`, `build-site` and `serve`. The metrics port exists only when
`OL_METRICS_ADDR` is set on the server; its address is not part of this
file. Switching off the public `/healthz` leaves the container image's
health check working, but a reverse proxy or uptime monitor that asks the
site's port needs another target. Details:
[Switching endpoints off](https://docs.openlitfass.org/?page=monitoring#switching-endpoints-off),
[Logs](https://docs.openlitfass.org/?page=monitoring#logs).

On the server, an `OL_` environment variable overrides the matching field
of this file, so one Compose file or CI job can change a setting without
editing it. Details:
[precedence](https://docs.openlitfass.org/?page=configuration#precedence).

## Result

<div data-cfg-output></div>
