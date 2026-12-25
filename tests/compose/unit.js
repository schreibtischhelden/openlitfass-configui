/* Unit tests of the compose generator (site/assets/composegen.js). */
import * as C from '../../site/assets/composegen.js';
import { eq, test } from '../sourcetest/harness.js';

const pin = window.COMPOSE_PIN;
const build = (input) => C.build(input, pin);
const inputs = window.COMPOSE_INPUTS;
const has = (text, part) => eq(text.indexOf(part) >= 0 ? part : text, part);
const lacks = (text, part) => eq(text.indexOf(part) >= 0 ? text : 'absent', 'absent');

Object.keys(inputs).forEach((name) => {
	test(`compose: ${name} gives ${name}.yaml`, () => {
		const got = build(inputs[name]);
		eq(got.problems, []);
		eq(got.compose, window.COMPOSE_FILES?.[name]);
	});
});

test('compose: the offered variables are those of variables.json', () => {
	const plain = C.variables.map((v) => {
		const out = { env: v.env, type: v.type, def: v.def };
		['choices', 'min', 'max'].forEach((key) => {
			if (key in v) out[key] = v[key];
		});
		return out;
	});
	eq(plain, window.COMPOSE_VARIABLES.offered);
});

test('compose: without input no OL_ variable is written', () => {
	const got = build({});
	lacks(got.compose, 'OL_');
	lacks(got.run, 'OL_');
	has(got.compose, `image: ghcr.io/schreibtischhelden/openlitfass:0.15.0@${pin.digest}`);
	// biome-ignore lint/suspicious/noTemplateCurlyInString: the text of the generated file, not a template
	has(got.run, '-v "${PWD}/my-calendar:/instance"');
	has(got.run, '-p 127.0.0.1:8080:8080');
});

test('compose: an unchanged select is not written, false is', () => {
	const got = build({ variables: { static_pages: 'default', sitemap: 'false' } });
	lacks(got.compose, 'OL_STATIC_PAGES');
	has(got.compose, 'OL_SITEMAP_GENERATOR: "false"');
	has(got.run, '-e OL_SITEMAP_GENERATOR=false');
});

test('compose: an invalid value is reported and left out', () => {
	const got = build({
		variables: { fetch_interval: '6', connection_limit: '0', shutdown_delay: '2m', further_languages: 'fr' },
	});
	eq(got.problems.length, 4);
	lacks(got.compose, 'OL_');
});

test('compose: moving tags and root are refused', () => {
	const got = build({ version: 'latest', user: '0:0' });
	eq(got.problems.length, 2);
	lacks(got.compose, ':latest');
	lacks(got.compose, 'user:');
});

test('compose: another version has no digest of the pinned one', () => {
	const got = build({ version: '0.14.0', variables: { language: 'de' } });
	has(got.compose, 'image: ghcr.io/schreibtischhelden/openlitfass:0.14.0\n');
	eq(got.notes.length, 2);
});

test('compose: without the pin file the version is asked for', () => {
	eq(C.build({}, null).problems.length, 1);
	eq(C.build({ version: '0.15.0' }, null).problems, []);
});

test('compose: the pin is read from the Dockerfile', () => {
	eq(C.parsePin(`# a comment\nFROM ghcr.io/schreibtischhelden/openlitfass:0.15.0@${pin.digest}\n`), pin);
	eq(C.parsePin('FROM ghcr.io/schreibtischhelden/openlitfass:latest'), null);
});

test('compose: paths are quoted for the shell and for YAML', () => {
	// biome-ignore lint/suspicious/noTemplateCurlyInString: the text of the generated file, not a template
	has(build({ folder: 'a "$x" `y`' }).run, '-v "${PWD}/a \\"\\$x\\" \\`y\\`:/instance"');
	has(build({ folder: 'a$b' }).compose, '"./a$$b:/instance"');
	has(build({ folder: '/srv/my calendar' }).run, "-v '/srv/my calendar:/instance'");
	has(build({ folder: 'C:\\cal' }).compose, '"C:\\\\cal:/instance"');
	eq(build({ folder: '~/cal' }).problems.length, 1);
	eq(build({ folder: 'a:b' }).problems.length, 1);
});

test('compose: secrets are files or come from .env, never inline', () => {
	const files = build({ credentials: 'OL_AUTH_ONE' });
	has(files.compose, 'OL_AUTH_ONE_FILE: /run/secrets/one');
	has(files.run, '-e OL_AUTH_ONE_FILE=/run/secrets/one');
	lacks(files.env, 'OL_AUTH_ONE');
	const env = build({ credentials: 'OL_AUTH_ONE', credentialsFrom: 'env' });
	// biome-ignore lint/suspicious/noTemplateCurlyInString: the text of the generated file, not a template
	has(env.compose, 'OL_AUTH_ONE: "${OL_AUTH_ONE:?set OL_AUTH_ONE in .env}"');
	has(env.run, '-e OL_AUTH_ONE ');
	has(env.env, "OL_AUTH_ONE=''");
	eq(build({ credentials: 'TOKEN OL_AUTH_X_FILE' }).problems.length, 2);
});

test('compose: Traefik publishes no site port and needs a hostname', () => {
	const got = build(inputs.traefik);
	lacks(got.compose, ':8080"');
	has(got.run, "--label 'traefik.http.routers.openlitfass.rule=Host(`calendar.example.test`)'");
	eq(build({ proxy: 'traefik' }).problems.length, 1);
});
