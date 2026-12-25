# Docker Compose

File `compose.yaml`

Run your instance on a server of your own: fill in what differs from the
defaults and this page writes a `compose.yaml`, an example `.env` and, instead
of Compose, a single `docker run` command for the
[openLitfass image](https://docs.openlitfass.org/?page=setup#run-as-a-container).
The container serves the site and fetches the sources. Nothing is sent to a
server.

A variable is only written when you set it here. It wins over the same
setting in `instance.json`; leave a field empty or on *As in instance.json*
to keep that
([precedence](https://docs.openlitfass.org/?page=configuration#precedence)).

<div data-cfg-compose-bar></div>

## Image

:::form
Image version = ___
Image digest = ___
:::

## Container

:::form
Instance folder = ___
Container name = ___
Run as user = ___
Restart policy = {(unless-stopped -> Unless stopped by hand), always -> Always, on-failure -> After a failure, no -> Never}
Memory limit = ___
Time zone = ___
Hardening = {(on -> On), off -> Off}
:::

## Network

With a reverse proxy on the same host, publish the site on this computer
only. `serve` speaks plain HTTP, so put HTTPS in front of it
([HTTPS](https://docs.openlitfass.org/?page=setup#https-and-a-custom-domain)).

:::form
Published on = {(local -> This computer only), all -> All network interfaces}
Port = ___
Metrics port = ___
Reverse proxy = {(none -> None or one without labels), traefik -> Traefik labels}
:::

For Traefik only; the site's port is then not published:

:::form
Proxy hostname = ___
Proxy network = ___
Entry point = ___
Certificate resolver = ___
:::

## Site

:::form
Static pages = {(default -> As in instance.json), true -> On, false -> Off}
Sitemap = {(default -> As in instance.json), true -> On, false -> Off}
Embed = {(default -> As in instance.json), true -> On, false -> Off}
Language = ___
Further languages = ___
:::

## Fetching

:::form
Fetch interval = ___
User Agent contact = ___
HTTP cache = {(default -> As in instance.json), true -> On, false -> Off}
Private addresses = {(default -> As in instance.json), true -> Sources may use them, false -> Blocked}
:::

## Serving and logs

:::form
Connection limit = ___
Connections per address = ___
Shutdown delay = ___
Client address in log = {(default -> As in instance.json), truncated -> Truncated, full -> Full, off -> Off}
Log format = {(default -> As in instance.json), text -> Text, json -> JSON}
Log level = {(default -> As in instance.json), debug -> Debug, info -> Info, warn -> Warnings, error -> Errors}
Update check = {(default -> Default: on), true -> On, false -> Off}
:::

## Credentials of sources

A source with `authEnv` reads its credentials from an `OL_AUTH_…` variable or
from the file named by `OL_AUTH_…_FILE`
([Sources with credentials](https://docs.openlitfass.org/?page=sources#sources-with-credentials)).
With secret files, put each value into `secrets/<name>.txt` next to
`compose.yaml`, readable by the user of the container, and keep that folder
out of Git.

:::form
Credential variables = [___]:3
Credentials from = {(file -> Secret files), env -> Variables from .env}
:::

<div data-cfg-compose></div>
