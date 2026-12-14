# instance.json

The instance's name, texts, time zone and links. Save the file as
`instance.json` in the instance directory; `serve` reads it at start-up, so
restart it after a change. Details:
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
Theme colour = ___
:::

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

## Fetching sources

:::form
Fetch interval = ___:number
Fetch timeout = ___:number
Max events per source = ___:number
Max connections = ___:number
HTTP cache = [x] keep responses and fetch only changes
Allow private addresses = [] let sources reach loopback, private and link-local addresses
:::

Turn the HTTP cache off only if a source misbehaves with conditional
requests. Details:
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

On the server, an `OL_` environment variable overrides the matching field
of this file, so one Compose file or CI job can change a setting without
editing it. Details:
[precedence](https://docs.openlitfass.org/?page=configuration#precedence).

## Result

<div data-cfg-output></div>
