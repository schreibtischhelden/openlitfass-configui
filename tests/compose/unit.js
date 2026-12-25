/* Unit tests of the compose generator (site/assets/composegen.js). */
import * as C from '../../site/assets/composegen.js';
import { fromDraft } from '../../site/assets/form/plaindraft.js';
import { messageOf } from '../../site/assets/messages.js';
import { instance } from '../../site/assets/schema/fields/instance.js';
import { pageSchema } from '../../site/assets/schema/pagekinds.js';
import { goDuration, ONLY_VARIABLES } from '../../site/assets/schema/variables.js';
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

/* the keys of instance.json by their variable */
const KEYS = new Map(
	Object.entries(instance.fields).flatMap(([key, { env }]) => (env ? [/** @type {const} */ ([env, key])] : [])),
);

test('compose: every variable of the schema of instance.json is offered or has a reason', () => {
	const { notOffered } = window.COMPOSE_VARIABLES;
	const known = new Set([...C.variables.map(({ env }) => env), ...Object.keys(notOffered)]);
	eq(
		[...KEYS.keys()].filter((env) => !known.has(env)),
		[],
	);
	const named = Object.entries(notOffered).flatMap(([env, why]) => {
		const key = /^instance\.json (\w+)$/.exec(why)?.[1];
		return key ? [[env, key]] : [];
	});
	eq(
		named.filter(([env, key]) => KEYS.get(env) !== key),
		[],
	);
});

test('compose: every offered or generated variable is in that schema or has a reason to stand alone', () => {
	const { generated } = window.COMPOSE_VARIABLES;
	const written = [...C.variables.map(({ env }) => env), ...Object.keys(generated)];
	eq(written.filter((env) => !KEYS.has(env)).sort(), Object.keys(ONLY_VARIABLES).sort());
});

test('compose: seconds become the shortest whole duration', () => {
	eq([0, 1, 60, 90, 5400, 21600, 31536000].map(goDuration), ['0s', '1s', '1m', '90s', '90m', '6h', '8760h']);
});

test('compose: every variable has its field in the form', () => {
	const { fields } = pageSchema('compose').root;
	eq(
		C.variables.filter(({ name }) => !fields[name]).map(({ env }) => env),
		[],
	);
});

test('compose: each problem names a field of the form', () => {
	const { fields } = pageSchema('compose').root;
	const { problems } = build({
		version: 'latest',
		digest: 'x',
		folder: '~',
		name: 'A',
		user: 'me',
		memory: '1',
		timezone: 'a b',
		port: '0',
		metricsPort: '0',
		proxy: 'traefik',
		proxyNetwork: 'a b',
		proxyEntrypoint: 'a b',
		proxyResolver: 'a b',
		credentials: 'TOKEN',
		variables: Object.fromEntries(C.variables.map(({ name }) => [name, 'a\nb'])),
	});
	eq(problems.length, 14 + C.variables.length);
	eq(
		problems.filter(({ path, code, values }) => {
			const text = messageOf('compose', { path, code, values });
			return !fields[path] || text.includes('{') || text.startsWith('problem.');
		}),
		[],
	);
});

test('compose: a draft from before the schema gives the values of the form', () => {
	const old = {
		image_version: '',
		port: '8085',
		memory_limit: 'many',
		static_pages: 'default',
		sitemap: 'false',
		further_languages: 'de',
		credential_variables: 'OL_AUTH_ONE\nOL_AUTH_TWO',
		gone: 'x',
	};
	const values = {
		port: 8085,
		sitemap: 'false',
		further_languages: 'de',
		credential_variables: ['OL_AUTH_ONE', 'OL_AUTH_TWO'],
	};
	eq(fromDraft(pageSchema('compose'), old), values);
	eq(fromDraft(pageSchema('compose'), values), values);
	eq(fromDraft(pageSchema('compose'), null), {});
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
	has(got.run, "--label 'traefik.http.routers.openlitfass.rule=Host(`termine.musterstadt.test`)'");
	eq(build({ proxy: 'traefik' }).problems.length, 1);
});
