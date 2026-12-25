/* The form values behind the files in this folder. scripts/test.sh loads the
   YAML files next to it and checks them with `docker compose config`; the
   unit tests check that the generator writes exactly these files. */
window.COMPOSE_PIN = { version: '0.15.0', digest: `sha256:${'0123456789abcdef'.repeat(4)}` };
window.COMPOSE_INPUTS = {
	defaults: {},
	full: {
		folder: 'instances/my calendar',
		user: '1000:1000',
		timezone: 'Europe/Berlin',
		publishedOn: 'all',
		port: '8085',
		metricsPort: '9095',
		memory: '512',
		variables: {
			static_pages: 'true',
			sitemap: 'true',
			fetch_interval: '1h',
			shutdown_delay: '10s',
			user_agent_contact: 'mailto:a$b@example.test',
		},
		credentials: 'OL_AUTH_ONE\nOL_AUTH_TWO',
	},
	traefik: {
		proxy: 'traefik',
		proxyHost: 'termine.musterstadt.test',
		proxyResolver: 'letsencrypt',
		credentials: 'OL_AUTH_ONE',
		credentialsFrom: 'env',
		hardening: 'off',
		memory: '0',
	},
};
