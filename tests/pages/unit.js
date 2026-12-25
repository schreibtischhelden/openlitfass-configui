/* Unit tests of the pure logic of the pages that edit no JSON file: the
   frame and the names of the pages of an instance (site/assets/sitepages/),
   the Legal page (site/assets/legal/) and the report of the start page
   (site/assets/workspaceui/). */

import * as CHECK from '../../site/assets/instancecheck.js';
import { existingNote, linksQuestion, otherLinks } from '../../site/assets/legal/rules.js';
import { imprintMarkdown, privacyMarkdown } from '../../site/assets/legal/templates.js';
import { messageOf, placeAt } from '../../site/assets/messages.js';
import { pageSchema } from '../../site/assets/schema/pagekinds.js';
import { escapeHtml, frameBody, frameHead, pageHref, siteOf } from '../../site/assets/sitepages/frame.js';
import { pageNameProblems, replaceQuestion } from '../../site/assets/sitepages/pagenames.js';
import { problems } from '../../site/assets/texts/en/problems.js';
import { editLink } from '../../site/assets/workspaceui/editlinks.js';
import { changesByPath, loadReportText } from '../../site/assets/workspaceui/loadreport.js';
import { describeProblem } from '../../site/assets/workspaceui/problemtext.js';
import { withForm } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

test('sitepages: links of the frame are web addresses or paths, escaped', () => {
	eq(escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
	eq(pageHref(' https://example.test/?a=1&b=2 '), 'https://example.test/?a=1&amp;b=2');
	eq(pageHref('impressum.html'), 'impressum.html');
	eq(pageHref('javascript:alert(1)'), '');
	eq(pageHref(undefined), '');
});

test('sitepages: without an instance the frame links the usual pages and the instance script', () => {
	eq(siteOf(null, false), { name: '', imprint: 'impressum.html', privacy: 'datenschutz.html', script: true });
	eq(siteOf({ name: ' Kiez ', imprintUrl: 'https://example.test/i' }, false), {
		name: 'Kiez',
		imprint: 'https://example.test/i',
		privacy: '',
		script: false,
	});
});

test('sitepages: head and body of the frame', () => {
	const site = siteOf({ name: 'A & B', privacyUrl: 'datenschutz.html' }, false);
	const head = frameHead(site);
	ok(head.indexOf('custom-script.js') < 0);
	ok(frameHead(siteOf(null, false)).indexOf('<script src="custom-script.js" defer></script>') >= 0);
	const body = frameBody(site, '<h1>Seite</h1>');
	ok(body.indexOf('<span>A &amp; B</span>') >= 0);
	ok(body.indexOf('<h1>Seite</h1>') >= 0);
	ok(body.indexOf('>Datenschutz</a>') >= 0);
	ok(body.indexOf('>Impressum</a>') < 0);
	ok(frameBody(siteOf(null, true), '').indexOf('<span>Zum Kalender</span>') >= 0);
});

test('sitepages: the name of a page', () => {
	eq(pageNameProblems('impressum', 'site/impressum.md', false), []);
	eq(pageNameProblems('', null, false).length, 1);
	ok(pageNameProblems('a b', null, false)[0].indexOf('“a b” cannot be the name') === 0);
	ok(pageNameProblems('impressum', 'site/impressum.md', true)[0].indexOf('already exists') >= 0);
	eq(replaceQuestion(['site/a.md']), 'site/a.md already exists in the loaded instance. Replace it?');
	eq(
		replaceQuestion(['site/a.md', 'site/a.html']),
		'site/a.md and site/a.html already exist in the loaded instance. Replace them?',
	);
});

test('legal: name, address and e-mail are required', () =>
	withForm(pageSchema('legal'), {}, (form) => {
		// Arrange
		const paths = () => form.problems().map(({ path }) => path);
		const values = { name: 'Musterverein', address: 'Weg 1', 'e-mail': 'a@example.test' };
		// Act and assert
		eq(paths(), ['name', 'address', 'e-mail']);
		form.load(values);
		eq(paths(), []);
		form.load({ ...values, 'e-mail': 'nobody' });
		eq(paths(), ['e-mail']);
	}));

test('legal: the hosting company is only asked for with a server of your own', () =>
	withForm(pageSchema('legal'), {}, (form) => {
		const isHidden = () => !!form.find('hosting_company').closest('[hidden]');
		eq(isHidden(), true);
		form.load({ hosting: 'server', hosting_company: 'Host GmbH' });
		eq(isHidden(), false);
	}));

test('legal: the links of instance.json that point elsewhere', () => {
	const inst = { imprintUrl: 'https://example.test/i', privacyUrl: 'datenschutz.html' };
	eq(otherLinks(inst), ['imprintUrl']);
	eq(otherLinks({}), []);
	eq(
		linksQuestion(inst, ['imprintUrl']),
		'instance.json links imprintUrl to “https://example.test/i”. Point it to the new pages?',
	);
	eq(existingNote([]), '. ');
	eq(existingNote(['site/impressum.html']), ' already has site/impressum.html; adding replaces it. ');
});

test('legal: the templates take the fields as plain text', () => {
	const v = {
		name: 'Kiez*verein*',
		address: 'Weg 1\n99999 Musterstadt',
		email: 'a@example.test',
		phone: '',
		responsible: '',
		responsibleAddress: '',
		hosting: 'github',
		hostingCompany: '',
		statistics: '',
		authority: '',
	};
	const imprint = imprintMarkdown(v);
	ok(imprint.indexOf('# Impressum\n') === 0);
	ok(imprint.indexOf('Kiez\\*verein\\*  \nWeg 1  \n99999 Musterstadt') >= 0);
	ok(imprint.indexOf('[a@example.test](mailto:a@example.test)') >= 0);
	const privacy = privacyMarkdown(v);
	ok(privacy.indexOf('# Datenschutzerklärung\n') === 0);
	ok(privacy.indexOf('GitHub Pages') >= 0);
	ok(privacy.indexOf('## Statistik') < 0);
	ok(/Art\. 77 DSGVO\)\.\n$/.test(privacy));
});

test('legal: hosting, statistics and authority change the privacy policy', () => {
	const privacy = privacyMarkdown({
		name: 'A',
		address: 'B',
		email: 'a@example.test',
		hosting: 'own',
		hostingCompany: 'Host GmbH\nServerweg 2',
		statistics: 'Plausible',
		authority: 'Behörde X',
	});
	ok(privacy.indexOf('Die Website liegt bei Host GmbH, Serverweg 2. ') >= 0);
	ok(privacy.indexOf('GitHub Pages') < 0);
	ok(privacy.indexOf('setzt sie Plausible ein. ') >= 0);
	ok(privacy.indexOf(', zum Beispiel bei: Behörde X.\n') >= 0);
	const sections = privacy.split('\n').filter((line) => /^## /.test(line));
	eq(sections, [
		'## Verantwortlich',
		'## Aufruf der Website',
		'## Keine Cookies, Einstellungen im Browser',
		'## Karten',
		'## Bilder der Veranstalter',
		'## Statistik',
		'## Links',
		'## Deine Rechte',
	]);
});

test('workspaceui: the report of loaded files', () => {
	const none = { added: [], replaced: [], invalid: [], ignored: [] };
	ok(loadReportText(none).indexOf('No configuration files found.') === 0);
	eq(loadReportText(Object.assign({}, none, { added: ['a'] })), '1 file loaded.');
	eq(
		loadReportText(
			{ added: ['a', 'b'], replaced: ['c'], invalid: ['d.json'], ignored: ['e.txt'] },
			{ label: 'example/repo' },
		),
		'2 files loaded from example/repo; 1 replaced; not valid JSON: d.json; ignored (not a configuration file): e.txt.',
	);
});

test('workspaceui: the changes of a migration step by file', () => {
	eq(
		changesByPath([
			{ path: 'instance.json', text: 'a' },
			{ path: 'site/css/theme.css', text: 'b' },
			{ path: 'instance.json', text: 'c' },
		]),
		{ 'instance.json': ['a', 'c'], 'site/css/theme.css': ['b'] },
	);
});

/* what the start page says about each problem of the files */
function said(files) {
	const texts = Object.fromEntries(Object.entries(files).map(([path, obj]) => [path, JSON.stringify(obj)]));
	return CHECK.problems(texts).map((problem) => describeProblem(problem, texts));
}

test('workspaceui: a problem names the file, the place, what to do and a link', () => {
	// Arrange and act
	const [problem] = said({
		'instance.json': { schemaVersion: '0.16.0', name: 'Kiez' },
		'categories.json': { fallback: 'Sonstiges', categories: [{ name: 'Sonstiges', icon: ['M0 0'] }] },
		'sources/kino.json': {
			label: 'Beispiel-Kino',
			type: 'html',
			url: 'https://kino.example.test/',
			mapping: { category: { default: 'Film' } },
		},
	});
	// Assert
	eq(problem, {
		name: 'Beispiel-Kino',
		file: 'sources/kino.json',
		place: 'Field mapping › category › Default',
		text: 'Choose a category of categories.json as “Default”, or add “Film” to it.',
		consequence: 'Until then such events get the fallback icon.',
		link: 'Go to Beispiel-Kino, category, Default',
		field: 'mapping.category.default',
	});
});

test('workspaceui: a field the core refuses is named with its section', () => {
	const found = said({
		'instance.json': { schemaVersion: '0.16.0', name: 'Kiez', logLevel: 'trace' },
		'places.json': {
			types: [{ name: 'Park', icon: ['M0 0'] }],
			places: [{ id: 'park', name: 'Stadtpark', type: 'Wald' }],
		},
		'sources/a.json': { type: 'ical', url: 'https://a.example.test/a.ics', area: { lat: 1, lng: 1 } },
		'inbox/fest.json': { date: '2999-06-20' },
	});
	eq(
		found.map((p) => `${p.name} | ${p.place} | ${p.link}`),
		[
			'Name and settings | Monitoring and logs › Log level | Go to Name and settings, Log level',
			'Places | Places › Stadtpark › Type | Go to Places, Stadtpark, Type',
			'Source | Filters › Area radius km | Go to sources/a.json, Area radius km',
			'Single event | Event › Title | Go to inbox/fest.json, Title',
		],
	);
	eq(
		[found[2].text, found[2].consequence],
		['Enter latitude, longitude and radius, or clear all three.', 'openLitfass skips this source until then.'],
	);
});

test('workspaceui: a source without an address is a problem at its URL', () => {
	const found = said({
		'instance.json': { schemaVersion: '0.16.0', name: 'Kiez' },
		'sources/a.json': { type: 'ical', label: 'Beispiel-Kino' },
		'sources/b.json': { type: 'ical', disabled: true },
		'sources/c.json': { preset: 'widget' },
		'sources/d.json': { type: 'rss', url: '' },
	});
	eq(
		found.map((p) => `${p.file} ${p.field} | ${p.link} | ${p.consequence}`),
		[
			'sources/a.json url | Go to Beispiel-Kino, URL | openLitfass skips this source until then.',
			'sources/d.json url | Go to sources/d.json, URL | openLitfass skips this source until then.',
		],
	);
});

test('workspaceui: a file that is no JSON', () => {
	const texts = { 'sources/a.json': '{' };
	const [problem] = CHECK.problems(texts).map((p) => describeProblem(p, texts));
	eq(problem.link, 'Go to sources/a.json');
	eq(problem.consequence, 'openLitfass skips this source until then.');
});

test('messages: every problem says how to fix it, without “invalid” or a bare “required”', () => {
	const texts = Object.entries(problems);
	eq(
		texts.filter(([, text]) => /\binvalid\b|\brequired\b/i.test(text)).map(([key]) => key),
		[],
	);
	eq(
		texts
			.filter(([, text]) => !/\b(Enter|Choose|Clear|Correct|Remove|Rename|Leave|Load|Pick|Move|pick)\b/.test(text))
			.map(([key]) => key),
		[],
	);
});

test('messages: a cause reads with the label of its field, at any place', () => {
	const file = { places: [{ id: 'park', name: 'Stadtpark' }] };
	eq(messageOf('places', { path: 'places[0].type', code: 'required' }, file), 'Enter “Type”.');
	eq(placeAt('places', 'places[0].type', file), ['Places', 'Stadtpark', 'Type']);
	eq(placeAt('source', 'categoryMap.Kino.de', { categoryMap: { 'Kino.de': 'Film' } }).at(-2), 'Kino.de');
});

test('workspaceui: the link of each kind of problem leads to its field', () => {
	const found = said({
		'instance.json': { schemaVersion: '0.16.0', name: 'Kiez', fuzzy_merge: true },
		'categories.json': { fallback: 'Sonstiges', categories: [{ name: 'Sonstiges' }] },
		'places.json': { types: [{ name: 'Park', icon: ['M0 0'] }], places: [] },
		'holidays.json': { ferien: ['bald'] },
		'sources/a.json': { type: 'ical', url: 'https://a.example.org/a.ics', place: 'see' },
		'inbox/fest.json': { title: 'Fest', repeat: { dates: ['karneval'] } },
	});
	eq(
		found.map((p) => `${p.file} ${p.field || '-'}`),
		[
			'instance.json -',
			'categories.json categories[0].icon',
			'sources/a.json place',
			'holidays.json ferien',
			'inbox/fest.json repeat.dates[0]',
		],
	);
});

test('workspaceui: the address of a field', () => {
	eq(editLink('instance.json', 'logLevel'), '?page=instance&field=logLevel');
	eq(editLink('sources/kino.json', 'area.radiusKm'), '?page=source&file=kino&field=area.radiusKm');
	eq(editLink('places.json', 'places[0].type'), '?page=places&field=places%5B0%5D.type');
	eq(editLink('sources/kino.json', ''), '?page=source&file=kino');
	eq(editLink('other.txt', 'name'), '');
});

test('messages: a problem of a page without a file of the core has the label of its field', () => {
	eq(
		messageOf('compose', { path: 'port', code: 'compose-number', values: { min: 1, max: 65535 } }),
		'Enter a number from 1 to 65535 for “Port”.',
	);
	eq(placeAt('legal', 'e-mail'), ['Who runs the site', 'E-mail']);
});
