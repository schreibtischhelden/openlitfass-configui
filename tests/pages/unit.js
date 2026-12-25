/* Unit tests of the pure logic of the pages that edit no JSON file: the
   frame and the names of the pages of an instance (site/assets/sitepages/),
   the Legal page (site/assets/legal/) and the report of the start page
   (site/assets/workspaceui/). */
import { existingNote, legalProblems, linksQuestion, otherLinks } from '../../site/assets/legal/rules.js';
import { imprintMarkdown, privacyMarkdown } from '../../site/assets/legal/templates.js';
import { escapeHtml, frameBody, frameHead, pageHref, siteOf } from '../../site/assets/sitepages/frame.js';
import { pageNameProblems, replaceQuestion } from '../../site/assets/sitepages/pagenames.js';
import { changesByPath, loadReportText } from '../../site/assets/workspaceui/loadreport.js';
import { eq, ok, test } from '../sourcetest/harness.js';

test('sitepages: links of the frame are web addresses or paths, escaped', () => {
	eq(escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
	eq(pageHref(' https://example.org/?a=1&b=2 '), 'https://example.org/?a=1&amp;b=2');
	eq(pageHref('impressum.html'), 'impressum.html');
	eq(pageHref('javascript:alert(1)'), '');
	eq(pageHref(undefined), '');
});

test('sitepages: without an instance the frame links the usual pages and the instance script', () => {
	eq(siteOf(null, false), { name: '', imprint: 'impressum.html', privacy: 'datenschutz.html', script: true });
	eq(siteOf({ name: ' Kiez ', imprintUrl: 'https://example.org/i' }, false), {
		name: 'Kiez',
		imprint: 'https://example.org/i',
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

test('legal: name, address and e-mail are required', () => {
	const v = { name: 'Kiezverein', address: 'Weg 1', email: 'a@example.org', hosting: 'github', hostingCompany: '' };
	eq(legalProblems(v), []);
	eq(legalProblems({ name: '', address: '', email: '', hosting: 'github', hostingCompany: '' }).length, 3);
	ok(legalProblems(Object.assign({}, v, { email: 'nobody' }))[0].indexOf('does not look like') >= 0);
	eq(legalProblems(Object.assign({}, v, { hostingCompany: 'Host GmbH' })).length, 1);
	eq(legalProblems(Object.assign({}, v, { hosting: 'own', hostingCompany: 'Host GmbH' })), []);
});

test('legal: the links of instance.json that point elsewhere', () => {
	const inst = { imprintUrl: 'https://example.org/i', privacyUrl: 'datenschutz.html' };
	eq(otherLinks(inst), ['imprintUrl']);
	eq(otherLinks({}), []);
	eq(
		linksQuestion(inst, ['imprintUrl']),
		'instance.json links imprintUrl to “https://example.org/i”. Point it to the new pages?',
	);
	eq(existingNote([]), '. ');
	eq(existingNote(['site/impressum.html']), ' already has site/impressum.html; adding replaces it. ');
});

test('legal: the templates take the fields as plain text', () => {
	const v = {
		name: 'Kiez*verein*',
		address: 'Weg 1\n13086 Berlin',
		email: 'a@example.org',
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
	ok(imprint.indexOf('Kiez\\*verein\\*  \nWeg 1  \n13086 Berlin') >= 0);
	ok(imprint.indexOf('[a@example.org](mailto:a@example.org)') >= 0);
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
		email: 'a@example.org',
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
