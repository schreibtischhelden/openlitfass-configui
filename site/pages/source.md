# Sources

File `sources/<name>.json`

One source is one file in the instance's `sources/` directory: an
iCalendar export, an RSS feed, a JSON API, an HTML page or a WordPress
calendar. Choose the type first; the page shows only the fields that type
uses. Details: [Sources](https://docs.openlitfass.org/?page=sources) and
[Source types](https://docs.openlitfass.org/?page=source-types).

Prefer the types in this order: `ical` needs no mapping and breaks least,
`rss` and `json` need a field mapping, `html` reads the page layout and
breaks when it changes.

<div data-cfg-import></div>

## Preset

For platforms that many sites use, the core ships a preset: choose it and
fill in a few values instead of type, selectors and field mapping. Details:
[Presets](https://docs.openlitfass.org/?page=source-types#presets).

:::form
Preset = {(none -> No preset: configure the source yourself)}
:::

<div data-cfg-preset-params></div>

## Type and address

:::form
Type* = {(ical -> iCalendar export .ics), rss -> RSS feed, json -> JSON API, html -> HTML page, wcs -> WordPress Weekly Class Schedule, openlitfass -> Another openLitfass instance}
URL* = ___:url
:::

## Opt-out signals and permission

:::form
Ignore robots = [] fetch even if robots.txt disallows it
Ignore TDM = [] fetch even if the site reserves text and data mining
Ignore noindex = [] keep events even if the page says noindex
Permission = [___]:2
Credentials variable = ___
:::

openLitfass sends its own User-Agent and respects the site's `robots.txt`,
TDM reservations and noindex signals before it uses a source. Tick an
*Ignore* box only if the publisher has allowed you to use the source, and
write down in *Permission* who allowed what and when, or the licence.
Details:
[User-Agent and robots.txt](https://docs.openlitfass.org/?page=sources#user-agent-and-robotstxt),
[other opt-out signals](https://docs.openlitfass.org/?page=sources#other-opt-out-signals),
[recording permission](https://docs.openlitfass.org/?page=sources#recording-permission).

If the publisher grants access with a login or token, enter in *Credentials
variable* only the **name** of an environment variable, such as
`OL_AUTH_VERANSTALTER`. Never enter the password or token here: source files
are public. The value goes into that variable on the machine that runs the
fetch, for example as a GitHub secret, as `basic:<user>:<password>` or
`bearer:<token>`. Credentials are sent over https only and only to the host
of the URL. Details:
[sources with credentials](https://docs.openlitfass.org/?page=sources#sources-with-credentials),
[credentials in GitHub Actions](https://docs.openlitfass.org/?page=setup#credentials-for-sources).

## Name and display

:::form
Label = ___
Homepage = ___:url
Source name = ___
Priority = ___:number
Source disabled = [] skip this source
:::

## Fetching

:::form
Timeout seconds = ___:number
:::

## Opening hours

For a source with one venue that lists exhibitions, festivals or other
events over several days: the core makes one event per opening day, with
that day's hours. The hours of the event (field mapping `hours`) go first,
then those of its place in places.json, then these. Without any, every day
is an all-day event. Details:
[Sources](https://docs.openlitfass.org/?page=sources).

:::form
Opening hours = ___
:::

## Several requests

For pages that need more than one request, for example a widget that lists
the event ids on one page and loads the entries from another address. Most
sources need none of this; leave it empty. It works with every type.
Details: [Steps](https://docs.openlitfass.org/?page=source-types#steps).

### Steps

Each step fetches a page before the main request and collects variables
from it. The steps run in the order of the list. Choose the type and the
URL, add the variables, then add the step.

:::form
Step type = {(html -> HTML page), json -> JSON response}
Step URL* = ___
[[ Add step ]]
:::

#### Variables of the step

:::form
Variable name* = ___
Variable selector = ___
Variable attribute = ___
Variable path = ___
Variable regex = ___
Variable split = ___
[[ Add variable ]]
:::

### Repeat the main request

One request per value of a variable, or per batch of values. The events of
all requests are combined; repeats are dropped.

:::form
Repeat for = ___
Query parameter = ___
Batch size = ___:number
:::

### Limits of the requests

:::form
Maximum requests = ___:number
Seconds between requests = ___:number
:::

## Options for iCalendar and WCS

:::form
Organizer = ___
Default location = ___
Family-friendly = [] every event
:::

## Options for iCalendar

:::form
UTC times as = ___
:::

## Options for WCS

:::form
WCS type IDs* = ___
:::

## Options for JSON

:::form
Items path = ___
Next page path = ___
Max pages = ___:number
:::

## Another openLitfass instance

The URL is the other instance's site, for example
`https://nachbarkiez.example.org`. The source takes over the events of that
instance's own sources, not those it took over from a third instance, and
no field mapping is needed. Each instance has its own `categories.json`:
where the other instance names a category differently, translate it in the
*Category map* below. Give it a negative priority, so that your own sources win when both report
an event, and keep only the events near you with an area under *Filters*
(or an include rule on the location, for example the postcodes
`\b1308[68]\b`). Details:
[openLitfass instances](https://docs.openlitfass.org/?page=source-types#openlitfass-instances).

## Options for HTML

:::form
Item selector* = ___
Section selector = ___
:::

### Values from the page

Each value is read from every event container and can be used as a path
in the field mapping below.

:::form
Value name* = ___
Selector = ___
Attribute = ___
Extract options = [] inner HTML [] all matches
Skip = ___:number
Regex = ___
[[ Add value ]]
:::

## Field mapping

How one item of the source becomes an event: one rule per target field.
An event needs at least a title and a date. Details:
[Field mapping](https://docs.openlitfass.org/?page=field-mapping).

For an event over several days, use one of these: `dateRange` reads both
days from one value such as `5. Dezember 2026 – 15. Januar 2027` (or a
single date), and sets the date over `start` and `date`; `endDate` is the
last day of an event starting on `date` or `start`; an `end` on a later
day, at least 24 hours after a timed start, does the same. `hours` reads
the event's own opening hours in OpenStreetMap `opening_hours` syntax, for
example `Tu-Su 11:00-18:00; PH off`. `dateRange` and `hours` take no
`format`.

:::form
Target field* = {(title), sourceId, description, category, organizer, url, image, locationName, locationAddress, locationLat, locationLng, placeRef, start, end, date, startTime, endTime, dateRange, endDate, hours, ticketRequired, registrationRequired, familyFriendly, cancelled, postponed, soldOut}
Path = ___
Template = ___
Regex = ___
Format = ___
Default = ___
Equals = ___
[[ Add rule ]]
:::

### Price

:::form
Amount path = ___
Free path = ___
Price unknown = [] if no price is found
Amount regex = ___
Advance path = ___
Advance regex = ___
Door path = ___
Door regex = ___
:::

## Filters

Filters apply after fetching and mapping. Past events are always dropped.

An area keeps only events within a radius around a point, after the
include and exclude rules below. An event counts with its own coordinates
(iCalendar `GEO`, another openLitfass instance), else with those of its
place in places.json; events without coordinates are dropped. Details:
[Area](https://docs.openlitfass.org/?page=sources#area).

:::form
Days ahead = ___:number
Place = ___
Area latitude = ___:number
Area longitude = ___:number
Area radius km = ___:number
Event images = [] keep the images the source provides
:::

### Category filter

Decide by the source's own category names, before the category map
translates them: which events to take and which of their categories to
keep. One name per line.
Details: [Category filter](https://docs.openlitfass.org/?page=categories#filtering-by-category).

:::form
Category separator = ___
Deny categories = [___]:3
Deny events without a category = [] drop events the source files under no category
Allow categories = [___]:2
Include categories = [___]:2
Exclude categories = [___]:2
Family-friendly categories = [___]:2
:::

### Allowed categories (deprecated)

:::form
Allowed categories = ___
:::

### Category map

Translate the source's categories into the instance's categories.

:::form
Source category* = ___
Instance category* = ___
[[ Add translation ]]
:::

### Category rules

Set the category by pattern, for sources that file very different events
under one category (workshops, markets and tours all under “Extra”). The
rules are checked in order and the first match wins; without a match the
category stays as it is. A rule on *category* sees the value after the
category map.

:::form
Match field = {(title), location, organizer, category, description}
Match pattern* = ___
New category* = ___
[[ Add category rule ]]
:::

### Include and exclude rules

*Include* keeps only events where at least one include rule matches;
*exclude* drops events where any exclude rule matches. The field
*location* covers the venue name and the address.

:::form
Rule = (x) include () exclude
Field = {(title), location, organizer, category, description}
Pattern* = ___
[[ Add rule ]]
:::

## Test with a sample

This page can't fetch the source's URL (the browser blocks requests to
other sites), so paste what the URL returns: the page source of an HTML
page, the JSON response, the RSS feed or the `.ics` file. The source as
configured above runs against it and the page shows what the core would
make of it: the values read from each item, the events and which of them
the filters keep. Nothing is fetched or sent.

A source that an instance would not load has nothing to preview: a field
the core does not know, an unknown type or preset, a missing preset
parameter, an area or a credentials variable it does not accept. The page
then shows the reason in place of the events.

The test mode does in the browser what the core does in Go, including Go's
regex syntax and time formats, and is checked against the core. It shows
only the first date of a repeating iCalendar event (RRULE) and only the
first day of an HTML, JSON or RSS event over several days, neither checks
nor applies opening hours, makes none of the requests of `steps` and
`forEach`, doesn't apply the area and doesn't cover WCS and openLitfass
sources. It never uses credentials: for a source
with a credentials variable, paste a sample you fetched yourself with the
publisher's login.

<div data-cfg-sourcetest></div>

## File

:::form
File name* = ___
:::

## Result

The `status` block that `fetch` writes into the file is left out; it is
written again on the next run.

<div data-cfg-output></div>
