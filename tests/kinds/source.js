/* The page of sources/<name>.json (site/assets/kinds/source/): its rules, the
   widgets, and the form with the real schema. */
import { spec as sourcePage } from '../../site/assets/kinds/source/page.js';
import { setPresets } from '../../site/assets/kinds/source/presets.js';
import { sourceRules } from '../../site/assets/kinds/source/rules.js';
import { SOURCE_TEMPLATES } from '../../site/assets/kinds/source/templates.js';
import { load } from '../../site/assets/schema/versions.js';
import { errorsOf, openRow, press, type } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

/** @type {Record<string, any>} */
const spec = sourcePage;
const PRESET = {
	name: 'widget',
	label: 'Widget',
	description: 'A widget.',
	params: { host: { label: 'Host', required: true }, language: { label: 'Language', default: 'de' } },
	source: { type: 'html', url: 'https://{host}/', itemSelector: 'li' },
};
const BASE = { type: 'ical', url: 'https://example.test/events.ics' };
const HTML = {
	type: 'html',
	url: 'https://example.test/',
	itemSelector: 'li',
	extract: { title: 'h2', day: '.day' },
	mapping: { title: { path: 'title' }, start: { path: 'day' } },
};
const PRESETS = { byName: { widget: PRESET }, loaded: true };

const rulesOf = (file, { name = 'quelle', known = {} } = {}) =>
	sourceRules(file, { file_name: name }, { presets: PRESETS, categories: null, places: null, ...known });
const pathsOf = (file, more) => rulesOf(file, more).map(({ path }) => path);

/* runs `use` with the page in the document */
async function withPage(use) {
	const main = document.createElement('main');
	main.innerHTML = '<div data-cfg-form></div><div data-cfg-sourcetest></div>';
	document.body.append(main);
	const ctx = { main, touched: false, bound: null, refresh: () => spec.changed(spec.build(ctx), ctx) };
	ctx.load = (obj) => spec.load(ctx, obj);
	try {
		await spec.prepare();
		setPresets([PRESET]);
		spec.init(ctx);
		return await use(ctx);
	} finally {
		main.remove();
	}
}
const fileOf = (ctx) => spec.build(ctx);
const input = (ctx, name) => ctx.main.querySelector(`[name="${name}"]`);
const shown = (ctx) => ctx.form.sections.filter(({ state }) => !state.hidden).map(({ id }) => id);

/* ---------- rules ---------- */

test('source: a file with a URL and a type has nothing to report', () => {
	eq(rulesOf(BASE), []);
	eq(rulesOf(HTML), []);
});

/* what is wrong, the file, the fields it is reported at */
/** @type {[string, any, string[]][]} */
const WRONG = [
	['a URL without a scheme', { ...BASE, url: 'example.test' }, ['url']],
	['an Ignore box without a permission', { ...BASE, ignoreTdm: true }, ['permission']],
	['a password as variable', { ...BASE, authEnv: 'basic:a:b', permission: 'x' }, ['authEnv']],
	['a wrong name of a variable', { ...BASE, authEnv: 'AUTH', permission: 'x' }, ['authEnv']],
	[
		'credentials over http',
		{ ...BASE, url: 'http://example.test', authEnv: 'OL_AUTH_X', permission: 'x' },
		['authEnv'],
	],
	['credentials without a permission', { ...BASE, authEnv: 'OL_AUTH_X' }, ['permission']],
	['a relative homepage', { ...BASE, homepage: 'example.test' }, ['homepage']],
	['wrong opening hours', { ...BASE, hours: 'whenever' }, ['hours']],
	['a part of an area', { ...BASE, area: { lat: 52.5 } }, ['area.lng']],
	['an area without a size', { ...BASE, area: { lat: 52.5, lng: 13.4, radiusKm: 0 } }, ['area.radiusKm']],
	['deprecated categories', { ...BASE, categories: ['a'] }, ['categories', 'categories']],
	['a WCS source without type IDs', { ...BASE, type: 'wcs' }, ['wcsTypeIds']],
	['the endpoint of WCS', { type: 'wcs', url: 'https://example.test/admin-ajax.php', wcsTypeIds: [1] }, ['url']],
	['an instance without a negative priority', { ...BASE, type: 'openlitfass' }, ['priority']],
	[
		'a page without values',
		{ type: 'html', url: 'https://example.test/', itemSelector: 'a, b' },
		['itemSelector', 'extract', 'mapping'],
	],
	['a feed without a date', { ...BASE, type: 'rss', mapping: { title: { path: 'title' } } }, ['mapping']],
	[
		'the date of the post',
		{ ...BASE, type: 'rss', mapping: { title: { path: 'title' }, start: { path: 'pubdate' } } },
		['mapping.start.path'],
	],
	[
		'a value that is not extracted',
		{ ...HTML, mapping: { ...HTML.mapping, start: { template: '{day|time} {section}' } } },
		['mapping.start.template', 'mapping.start.template'],
	],
	[
		'two kinds of price',
		{ ...HTML, mapping: { ...HTML.mapping, price: { amountPath: 'a', doorPath: 'b' } } },
		['mapping.price.amountPath'],
	],
];
WRONG.forEach(([what, file, paths]) => {
	test(`source: reports ${what} at its field`, () => eq(pathsOf(file), paths));
});

test('source: a date range is a date; section is a value of a page with a section selector', () => {
	const mapping = { title: { path: 'title' }, dateRange: { template: '{section}' } };
	eq(pathsOf({ ...HTML, sectionSelector: 'h3', mapping }), []);
	eq(pathsOf({ ...HTML, mapping }), ['mapping.dateRange.template']);
});

test('source: a preset is checked for its parameters only', () => {
	eq(rulesOf({ preset: 'widget', params: { host: 'example.test' } }), []);
	eq(pathsOf({ preset: 'widget', params: { other: 'x' } }), ['params.host', 'params.other']);
	eq(pathsOf({ preset: 'gone' }), ['preset']);
	eq(pathsOf({ preset: 'gone' }, { known: { presets: { byName: {}, loaded: false } } }), []);
});

test('source: categories and places are compared with the instance', () => {
	const known = { categories: { names: ['Kultur'], from: 'x' }, places: { names: ['halle'], from: 'y' } };
	const file = {
		...BASE,
		place: 'saal',
		categoryMap: { Konzert: 'Kultur', Kino: 'Film' },
		categoryRules: [{ field: 'title', regex: 'a', category: 'Tanz' }],
	};
	eq(pathsOf(file, { known }), ['categoryMap.Kino', 'categoryRules[0].category', 'place']);
	// without an instance there is one note, not one per name
	eq(pathsOf(file), ['categoryMap.Konzert']);
});

test('source: a file named like a template is not read', () => {
	eq(pathsOf(BASE, { name: 'a.example' }), ['file_name']);
});

/* ---------- the form ---------- */

/** @param {any} ctx */
const opened = (ctx) => ctx.form.sections.filter(({ element }) => !element.hidden && element.open).map(({ id }) => id);

/** @type {[string, string[]][]} what a loaded file opens: a value alone opens nothing */
const OPENS = [
	['html', ['basics', 'html', 'mapping']],
	['json', ['basics', 'json', 'mapping']],
	['rss', ['basics', 'mapping']],
	['ical', ['basics']],
	['wcs', ['basics', 'wcs']],
];
OPENS.forEach(([name, ids]) => {
	test(`source: a loaded  source opens only its required and open sections`, () =>
		withPage((ctx) => {
			spec.load(ctx, { ...SOURCE_TEMPLATES[name], label: 'Beispiel', daysAhead: 30, hours: 'Mo 10:00-12:00' });
			ctx.form.setExtras({ file_name: 'beispiel' });
			const withProblem = ctx.form.sections.filter(({ state }) => state.problems).map(({ id }) => id);
			eq(
				opened(ctx).filter((id) => !withProblem.includes(id)),
				ids.filter((id) => !withProblem.includes(id)),
			);
		}));
});

test('source: a new file asks for the type and shows no part of a type', () =>
	withPage((ctx) => {
		const always = ['basics', 'permission', 'requests', 'filters'];
		const last = ['categoryFilter', 'categoryMap', 'categoryRules', 'rules'];
		eq(shown(ctx), [...always, ...last]);
	}));

/** @type {[string, string[]][]} */
const PARTS = [
	['ical', ['hours', 'icalWcs', 'ical', 'translations']],
	['rss', ['hours', 'mapping', 'translations']],
	['json', ['hours', 'json', 'mapping', 'translations']],
	['html', ['hours', 'html', 'mapping', 'translations']],
	['wcs', ['icalWcs', 'wcs', 'translations']],
	['openlitfass', ['openlitfass']],
];
PARTS.forEach(([name, parts]) => {
	test(`source: the type ${name} has its parts of the form`, () =>
		withPage((ctx) => {
			const before = shown(ctx);
			type(input(ctx, 'type'), name);
			ctx.form.update();
			eq(
				shown(ctx).filter((id) => !before.includes(id)),
				parts,
			);
		}));

	test(`source: the example for ${name} is unchanged and has nothing to correct`, () =>
		withPage((ctx) => {
			if (!SOURCE_TEMPLATES[name]) return;
			spec.load(ctx, SOURCE_TEMPLATES[name]);
			ctx.form.setExtras({ file_name: 'beispiel' });
			eq(fileOf(ctx), SOURCE_TEMPLATES[name]);
			const blocking = spec
				.validate({}, ctx)
				.filter(({ path }) => !/^(categoryMap|mapping|priority|categoryRules)/.test(path));
			eq(
				blocking.map(({ path, text }) => `${path}: ${text}`),
				[],
			);
		}));
});

test('source: another type leaves the fields of the old one out and says so', () =>
	withPage((ctx) => {
		spec.load(ctx, { ...HTML, status: { lastError: 'x' }, more: 1 });
		type(input(ctx, 'type'), 'json');
		const { file, leftOut } = ctx.form.content();
		eq(file, { type: 'json', url: HTML.url, mapping: HTML.mapping, status: { lastError: 'x' }, more: 1 });
		eq(leftOut, ['itemSelector', 'extract']);
		eq(spec.notes(ctx).length, 2);
	}));

/* what a file with a preset holds: parameters, overrides, unknown keys */
const WITH_PRESET = {
	label: 'Widget',
	preset: 'widget',
	params: { host: 'example.test' },
	itemsPath: 'kept',
	mapping: { title: { path: 'x', more: 1 } },
	forEach: { var: 'months', other: true },
	hours: 'Mo-Fr 10:00-18:00',
	status: { lastSuccess: '2026-12-01T00:00:00Z' },
};

test('source: a file with a preset stays as it is, with the overrides the form does not show', () =>
	withPage((ctx) => {
		spec.load(ctx, WITH_PRESET);
		eq(ctx.form.content(), { file: WITH_PRESET, leftOut: [] });
		const parts = shown(ctx);
		ok(parts.includes('hours'), 'no opening hours');
		eq(
			parts.filter((id) => ['html', 'json', 'mapping', 'openlitfass'].includes(id)),
			[],
		);
		spec.changed(fileOf(ctx), ctx);
		const note = ctx.main.querySelector('[data-cfg-preset-kept]');
		eq([note.hidden, note.textContent.includes('itemsPath, mapping, forEach')], [false, true]);
		type(input(ctx, 'params.host'), 'www.example.test');
		eq(fileOf(ctx), { ...WITH_PRESET, params: { host: 'www.example.test' } });
	}));

test('source: a preset takes the place of what was configured before', () =>
	withPage((ctx) => {
		spec.load(ctx, HTML);
		type(input(ctx, 'preset'), 'widget');
		type(input(ctx, 'params.host'), ' example.test ');
		const { file, leftOut } = ctx.form.content();
		eq(file, { preset: 'widget', params: { host: 'example.test' } });
		eq(leftOut, ['type', 'url', 'itemSelector', 'extract', 'mapping']);
		type(input(ctx, 'preset'), '');
		eq(fileOf(ctx), HTML);
	}));

test('source: a preset this config UI does not know keeps its parameters and the opening hours', () =>
	withPage((ctx) => {
		const file = { preset: 'later', params: { id: '7' }, hours: 'Mo-Fr 10:00-18:00', extract: { a: 'b' } };
		spec.load(ctx, file);
		eq(ctx.form.content(), { file, leftOut: [] });
		eq([input(ctx, 'preset').value, input(ctx, 'params.id').value], ['later', '7']);
	}));

test('source: a missing parameter is reported at its input', () =>
	withPage((ctx) => {
		ctx.bound = 'sources/a.json';
		spec.load(ctx, { preset: 'widget' });
		eq(input(ctx, 'params.host').getAttribute('aria-invalid'), 'true');
		ok(errorsOf(ctx.form.element).includes('Enter “Host”.'));
		eq(ctx.form.find('params.host').name, 'params.host');
	}));

test('source: events without a category are denied with a checkbox', () =>
	withPage((ctx) => {
		const file = { ...BASE, categoryFilter: { deny: ['Kurs', ''], allow: ['Fest'] } };
		spec.load(ctx, file);
		const names = input(ctx, 'categoryFilter.deny');
		const none = input(ctx, 'categoryFilter.deny.none');
		eq([fileOf(ctx), names.value, none.checked], [file, 'Kurs', true]);
		type(names, 'Kurs\n Markt \n');
		eq(fileOf(ctx).categoryFilter.deny, ['', 'Kurs', 'Markt']);
		none.checked = false;
		type(names, '');
		eq(fileOf(ctx).categoryFilter, { allow: ['Fest'] });
		none.checked = true;
		eq(fileOf(ctx).categoryFilter.deny, ['']);
	}));

test('source: family-friendly categories keep the other attributes of the file', () =>
	withPage((ctx) => {
		const loaded = { Kinder: { familyFriendly: true, more: 1 }, Kurs: { familyFriendly: false }, Musik: { other: 2 } };
		spec.load(ctx, { ...BASE, categoryAttributes: loaded });
		const names = input(ctx, 'categoryAttributes');
		eq([names.value, fileOf(ctx).categoryAttributes], ['Kinder', loaded]);
		type(names, 'Kinder\nMusik\nZirkus');
		eq(fileOf(ctx).categoryAttributes, {
			...loaded,
			Musik: { other: 2, familyFriendly: true },
			Zirkus: { familyFriendly: true },
		});
	}));

test('source: a step is added with a variable, which can then be repeated', () =>
	withPage((ctx) => {
		spec.load(ctx, BASE);
		const box = ctx.form.at('steps').element;
		const [, addStep] = [...box.querySelectorAll('.cfg-add')];
		addStep.click();
		type(input(ctx, 'steps.*.url'), 'https://example.test/list');
		const inner = ctx.main.querySelector('#field-steps-collect');
		inner.querySelector('.cfg-add').click();
		type(input(ctx, 'steps.*.collect.key'), 'ids');
		type(input(ctx, 'steps.*.collect.*.path'), 'a');
		press(inner, 'Add variable');
		eq(document.activeElement.getAttribute('name'), 'steps.*.collect.*.selector');
		type(input(ctx, 'steps.*.collect.*.selector'), 'a');
		press(inner, 'Add variable');
		press(inner, 'Cancel');
		[...box.querySelectorAll('.cfg-entry > .cfg-actions > .cfg-primary')].pop().click();
		eq(fileOf(ctx).steps, [{ url: 'https://example.test/list', collect: { ids: { selector: 'a', path: 'a' } } }]);
		ctx.form.update();
		eq(
			[...input(ctx, 'forEach.var').list.options].map(({ value }) => value),
			['ids', 'months'],
		);
	}));

test('source: a value of a page is a text until it has more than a selector', () =>
	withPage((ctx) => {
		spec.load(ctx, HTML);
		const box = ctx.form.at('extract').element;
		openRow(box, 'title');
		type(input(ctx, 'extract.*.attr'), 'href');
		press(box, 'Save changes');
		eq(fileOf(ctx).extract, { title: { selector: 'h2', attr: 'href' }, day: '.day' });
	}));

test('source: an instance in the old format is not offered what 0.16.0 brought', async () => {
	const { fields } = (await load('none')).schema('source').root;
	const { sections } = (await load('none')).schema('source');
	eq(
		['hours' in fields, 'dateRange' in fields.mapping.fields, sections.some(({ id }) => id === 'hours')],
		[false, false, false],
	);
	ok(sections.some(({ id }) => id === 'openlitfass'));
});

/* ---------- the files of the core ---------- */

Object.entries(window.CORE_EXAMPLES || {})
	.filter(([path]) => path.startsWith('sources/'))
	.forEach(([path, file]) => {
		test(`source: the page keeps ${path} as it is`, () =>
			withPage((ctx) => {
				setPresets(Object.values(window.CORE_PRESETS));
				ctx.bound = path;
				spec.load(ctx, file);
				eq(ctx.form.content(), { file, leftOut: [] });
				eq(
					spec.validate({}, ctx).filter(({ path: at }) => /^(preset|params|type|url|steps|extract)/.test(at)),
					[],
				);
			}));
	});

test('source: a further language keeps what differs from the source', () =>
	withPage((ctx) => {
		const file = {
			...HTML,
			translations: {
				en: {
					url: 'https://example.test/en/',
					extract: { day: { selector: 'p', regex: '\\d+ [ap]m' } },
					mapping: { start: { format: '2 Jan 2006 3 pm' } },
				},
			},
		};
		eq(rulesOf(file), []);
		spec.load(ctx, file);
		eq(fileOf(ctx), file);
		eq(ctx.form.content().leftOut, []);
	}));

test('source: its own language is not among the other ones', () => {
	const file = { ...HTML, language: 'en-GB', translations: { en: {} } };
	eq(
		rulesOf(file).map(({ path }) => path),
		['translations.en'],
	);
	eq(rulesOf({ ...file, translations: { de: {} } }), []);
	eq(rulesOf({ ...file, language: 'English' }), []);
});

test('source: no example sets daysAhead, so a new source takes that of the instance', () => {
	eq(
		Object.keys(SOURCE_TEMPLATES).filter((name) => 'daysAhead' in SOURCE_TEMPLATES[name]),
		[],
	);
});
