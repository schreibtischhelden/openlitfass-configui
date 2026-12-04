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

## Fetching sources

:::form
HTTP cache = [x] keep responses and fetch only changes
:::

Turn the HTTP cache off only if a source misbehaves with conditional
requests. Details:
[HTTP cache](https://docs.openlitfass.org/?page=sources#http-cache).

## Result

<div data-cfg-output></div>
