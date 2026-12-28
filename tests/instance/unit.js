/* Unit tests of the instance.json form (schema/fields/instance.js and
   kinds/instance/). The limits themselves are held to the core by
   parity_test.go. */
import * as CORE from '../../site/assets/corecheck.js';
import { createForm } from '../../site/assets/form/form.js';
import { spec } from '../../site/assets/kinds/instance/page.js';
import { instanceRules } from '../../site/assets/kinds/instance/rules.js';
import { LATEST } from '../../site/assets/migrations.js';
import { instance } from '../../site/assets/schema/fields/instance.js';
import { load } from '../../site/assets/schema/versions.js';
import * as WS from '../../site/assets/workspace.js';
import { errorsOf, settle, type } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const LANGUAGES = window.INSTANCE_LANGUAGES || {};
const NEW_FILE = { schemaVersion: LATEST, name: '' };

/* runs `use` with the context of the page in the document */
async function withPage(use) {
	const main = document.createElement('main');
	main.innerHTML = '<div data-cfg-form></div>';
	document.body.append(main);
	const ctx = { main, touched: false, bound: null, refresh: () => ctx.form.update() };
	try {
		await spec.prepare();
		spec.init(ctx);
		return await use(ctx);
	} finally {
		main.remove();
	}
}
const fileOf = (ctx) => spec.build(ctx);

/* the problems of a file by the schema and the rules, as “path: text” */
const problems = (file) =>
	withPage((ctx) => {
		spec.load(ctx, { schemaVersion: LATEST, name: 'Kiez', ...file });
		return spec.validate({}, ctx).map(({ path, text }) => `${path}: ${text}`);
	});
const pathsOf = async (file) => (await problems(file)).map((text) => text.split(': ')[0]);

const numbers = Object.entries(instance.fields).filter(([, entry]) => entry.control === 'number');
const coreProblems = (file) => CORE.file('instance.json', { name: 'Kiez', ...file }, {});

test('instance: every number has limits and a default, every checkbox a default', () => {
	const incomplete = Object.entries(instance.fields).filter(
		([key, { control, min, max, default: byDefault }]) =>
			(control === 'number' &&
				[min, max, ['mapMinZoom', 'mapBorder', 'daysAhead', 'defaultDuration'].includes(key) ? 0 : byDefault].includes(
					undefined,
				)) ||
			(control === 'checkbox' && byDefault === undefined),
	);
	eq(
		incomplete.map(([key]) => key),
		[],
	);
	eq(numbers.length, 20);
});

test('instance: the form and the check of a loaded instance take the limits and nothing outside them', async () => {
	for (const [key, { min, max, zeroUnset }] of numbers) {
		for (const value of [min, max, ...(zeroUnset ? [0] : [])])
			eq([await pathsOf({ [key]: value }), coreProblems({ [key]: value })], [[], []], key);
		for (const value of [zeroUnset ? -1 : min - 1, max + 1]) {
			eq(await pathsOf({ [key]: value }), [key], `${key}: ${value}`);
			eq(coreProblems({ [key]: value }).length, 1, `${key}: ${value}`);
		}
		eq(await pathsOf({ [key]: 1.5 }), [key], `${key}: 1.5`);
	}
});

test('instance: the map settings', async () => {
	const area = { south: 51.12, west: 10.4, north: 51.2, east: 10.5 };
	const tiles = 'tiles/{z}/{x}/{y}.webp';
	eq(await problems({ mapTiles: tiles, mapArea: area, mapMinZoom: 12, mapMaxZoom: 17 }), []);
	eq(await pathsOf({ mapTiles: tiles.replace('{z}', '12') }), ['mapTiles']);
	eq(await pathsOf({ mapTiles: `/${tiles}` }), ['mapTiles']);
	eq(await pathsOf({ mapArea: { ...area, north: 51 } }), ['mapArea.north']);
	eq(await pathsOf({ mapArea: { south: 51.12 } }), ['mapArea.west']);
	eq(await pathsOf({ mapMinZoom: 15, mapMaxZoom: 14 }), ['mapMaxZoom']);
	eq(coreProblems({ mapArea: { ...area, north: 86 } }).length, 1);
});

test('instance: the choices are taken in any case, as in the core, and kept as they are', () =>
	withPage((ctx) => {
		const file = { ...NEW_FILE, name: 'Kiez', logClientIp: ' OFF', logFormat: 'JSON', logLevel: 'Warn ' };
		spec.load(ctx, file);
		eq(fileOf(ctx), file);
		eq(spec.validate({}, ctx), []);
		eq(ctx.form.find('logFormat').value, 'json');
		eq(coreProblems(file), []);
	}));

test('instance: a value that is none of the choices is reported', async () => {
	for (const key of ['logClientIp', 'logFormat', 'logLevel']) {
		eq(await pathsOf({ [key]: 'loud' }), [key]);
		eq(coreProblems({ [key]: 'loud' }).length, 1);
	}
});

test('instance: the language tags the core takes', async () => {
	for (const language of LANGUAGES.validTags) eq([await problems({ language }), coreProblems({ language })], [[], []]);
	for (const language of LANGUAGES.invalidTags) {
		eq(await pathsOf({ language }), ['language'], language);
		eq(coreProblems({ language }).length, 1, language);
	}
});

test('instance: further languages must have texts and differ from the language', () => {
	const found = (file) => instanceRules({ schemaVersion: LATEST, ...file }).map(({ path }) => path);
	eq(found({ language: 'de', languages: ['en'] }), []);
	eq(found({ languages: [' DE '] }), []);
	eq(found({ languages: 'en' }), []);
	eq(found({ language: 'de-AT', languages: ['de'] }), ['languages']);
	eq(found({ languages: ['en'] }), ['languages']);
	eq(found({ languages: ['fr'] }), ['languages']);
	eq(found({ language: 'fr', languages: ['de', 'de'] }), ['languages']);
});

test('instance: a language the config UI does not know has a checkbox of its own', () =>
	withPage((ctx) => {
		const file = { ...NEW_FILE, name: 'Kiez', languages: ['fr', ' DE'] };
		spec.load(ctx, file);
		const boxes = [...ctx.main.querySelectorAll('[name="languages"]')];
		eq(
			boxes.map((box) => [box.value, box.checked]),
			[
				['de', true],
				['en', false],
				['fr', true],
			],
		);
		eq(fileOf(ctx), file);
		boxes[2].checked = false;
		eq(fileOf(ctx).languages, ['de']);
	}));

test('instance: addresses, time zone, short name and contact are checked', () => {
	const found = (file) =>
		instanceRules({ schemaVersion: LATEST, ...file }, {}, { zones: ['Europe/Berlin'] }).map(({ path }) => path);
	eq(found({ baseUrl: 'HTTPS://kiez.test', timezone: 'Europe/Berlin', userAgentContact: 'MAILTO:a@kiez.test' }), []);
	eq(found({ timezone: 'UTC', shortName: 'Kiez-Termine', issuesUrl: 'https://kiez.test/issues' }), []);
	eq(found({ baseUrl: 'kiez.test/' }), ['baseUrl', 'baseUrl']);
	eq(found({ sitemap: true }), ['baseUrl']);
	eq(found({ timezone: 'Mars/Olympus', shortName: 'Kiez-Termine!', issuesUrl: 'issues' }), [
		'shortName',
		'timezone',
		'issuesUrl',
	]);
	eq(found({ userAgentContact: 'me (at) kiez.test' }), ['userAgentContact']);
});

test('instance: a value of another type is reported once', async () => {
	for (const key of ['shortName', 'baseUrl', 'timezone', 'issuesUrl', 'userAgentContact'])
		eq(await pathsOf({ [key]: 1234567890123 }), [key]);
});

test('instance: the theme colour is a hex colour', async () => {
	eq(await pathsOf({ themeColor: '#2F3E4E' }), []);
	eq(await pathsOf({ themeColor: '#abc' }), []);
	eq(await pathsOf({ themeColor: 'teal' }), ['themeColor']);
});

/* ---------- schemaVersion ---------- */

test('instance: a new file has the current format, a loaded one keeps what it says', () =>
	withPage((ctx) => {
		eq(fileOf(ctx), NEW_FILE);
		eq(Object.keys(fileOf(ctx)), ['schemaVersion', 'name']);
		spec.load(ctx, { name: 'Kiez' });
		eq(fileOf(ctx), { name: 'Kiez' });
		spec.load(ctx, { schemaVersion: '9.0.0', name: 'Kiez' });
		eq(fileOf(ctx), { schemaVersion: '9.0.0', name: 'Kiez' });
		spec.load(ctx, {});
		eq(fileOf(ctx), NEW_FILE);
	}));

test('instance: the draft of an empty form shows no errors', () =>
	withPage((ctx) => {
		spec.load(ctx, NEW_FILE);
		eq(errorsOf(ctx.main), []);
	}));

test('instance: an outdated and a wrong format are reported', () => {
	const found = (file) => instanceRules(file).map(({ path }) => path);
	eq(found({}), ['schemaVersion']);
	eq(found({ schemaVersion: 'x' }), ['schemaVersion']);
	eq(found({ schemaVersion: LATEST }), []);
});

test('instance: an older format is no problem while the instance is kept in it', async () => {
	const file = { name: 'Kiez', language: 'de' };
	const found = (config, known) => instanceRules(config, {}, known).map(({ path }) => path);
	eq(found(file, { schema: 'none' }), []);
	eq(found({ ...file, schemaVersion: '0.15.2' }, { schema: 'none' }), []);
	eq(found({ ...file, schemaVersion: 'x' }, { schema: 'none' }), ['schemaVersion']);
	const entries = [{ path: 'instance.json', read: () => Promise.resolve(JSON.stringify(file)) }];
	try {
		await WS.importEntries(entries, true, undefined, async () => 'keep');
		await withPage((ctx) => {
			spec.load(ctx, file);
			eq([ctx.version.id, spec.validate({}, ctx), fileOf(ctx)], ['none', [], file]);
			eq(ctx.form.find('language').value, 'de');
			eq(ctx.form.find('languages'), null);
		});
	} finally {
		WS.clear();
	}
	eq(await pathsOf({ schemaVersion: '0.15.2' }), ['schemaVersion']);
});

test('instance: the format “none” has its own default of the language and no further languages', async () => {
	const { fields } = (await load('none')).schema('instance').root;
	eq([fields.language.default, fields.languages, fields.schemaVersion], ['de', undefined, undefined]);
	const form = createForm((await load('none')).schema('instance'), {
		rules: instanceRules,
		widgets: { contact: () => ({ element: document.createElement('div'), get: () => ({}), set: () => {} }) },
		fixed: () => ({ schemaVersion: LATEST }),
	});
	form.load({});
	eq(form.content().file, { name: '' });
});

/* ---------- what is written ---------- */

test('instance: explicit defaults and unknown keys of a loaded file are kept, a new file leaves defaults out', () =>
	withPage((ctx) => {
		const file = {
			schemaVersion: LATEST,
			name: 'Kiez',
			timezone: 'Europe/Berlin',
			languages: [],
			staticPages: false,
			maxConnections: 256,
			httpCache: true,
			logLevel: 'info',
			analytics: { ids: [1] },
		};
		spec.load(ctx, file);
		eq(JSON.stringify(fileOf(ctx)), JSON.stringify(file));
		type(ctx.form.find('name'), 'Kiez 2');
		eq(fileOf(ctx), { ...file, name: 'Kiez 2' });
		spec.load(ctx, {});
		type(ctx.form.find('timezone'), 'Europe/Berlin');
		type(ctx.form.find('logLevel'), 'info');
		type(ctx.form.find('maxConnections'), '256');
		eq(fileOf(ctx), NEW_FILE);
	}));

/* ---------- the User-Agent contact ---------- */

test('instance: the contact shows the base URL and is left out of the file until it is one of its own', () =>
	withPage((ctx) => {
		const input = ctx.form.find('userAgentContact');
		const base = ctx.form.find('baseUrl');
		const contact = () => fileOf(ctx).userAgentContact;
		type(base, 'https://kiez.test');
		ctx.refresh();
		eq([input.value, contact()], ['https://kiez.test', undefined]);
		type(input, ' mailto:a@kiez.test ');
		type(base, 'https://kiez2.test');
		ctx.refresh();
		eq(contact(), 'mailto:a@kiez.test');
		type(input, 'https://kiez2.test');
		eq(contact(), undefined);
		type(input, '');
		ctx.refresh();
		eq([input.value, contact()], ['https://kiez2.test', undefined]);
	}));

test('instance: a loaded contact is kept, one that is the base URL follows it when that changes', () =>
	withPage((ctx) => {
		const input = ctx.form.find('userAgentContact');
		const base = ctx.form.find('baseUrl');
		const contact = () => fileOf(ctx).userAgentContact;
		const file = { ...NEW_FILE, baseUrl: 'https://kiez.test' };
		spec.load(ctx, { ...file, userAgentContact: 'mailto:a@kiez.test' });
		eq([input.value, contact()], ['mailto:a@kiez.test', 'mailto:a@kiez.test']);
		spec.load(ctx, { ...file, userAgentContact: 'https://kiez.test' });
		eq(contact(), 'https://kiez.test');
		type(base, 'https://kiez2.test');
		ctx.refresh();
		eq([input.value, contact()], ['https://kiez2.test', undefined]);
	}));

test('instance: a wrong contact is shown at its input after the user has left it', () =>
	withPage(async (ctx) => {
		const input = ctx.form.find('userAgentContact');
		type(input, 'nobody');
		input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		await settle();
		eq(errorsOf(ctx.main).length, 1);
		eq(input.getAttribute('aria-invalid'), 'true');
		ok(input.closest('fieldset').getAttribute('aria-describedby').includes('error'), 'not described by the error');
	}));
