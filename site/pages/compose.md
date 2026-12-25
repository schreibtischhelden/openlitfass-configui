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

<div data-cfg-form></div>

<div data-cfg-compose></div>
