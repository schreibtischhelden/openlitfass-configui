/* Unit tests of site/assets/sourcetest.js: the parts where Go and
   JavaScript differ, and what the parity tests can't cover because it
   depends on the current date. */
import { languages, logChoices, SERVE_LIMITS } from '../../site/assets/kinds/instance/fields.js';
import { spec as instanceSpec } from '../../site/assets/kinds/instance/page.js';
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;
const TZ = 'Europe/Berlin';

function match(pattern, s) {
	const rx = I.goRegexp(pattern);
	if (rx.error) throw rx.error;
	return I.regexValue(rx, s);
}

function errorKind(pattern) {
	const rx = I.goRegexp(pattern);
	return rx.error ? rx.error.kind : '';
}

function parse(layout, value) {
	const p = I.parseLayout(layout, value);
	if (p.error) return p.error;
	return I.localParts(I.toInstant(p, TZ), TZ).join(' ');
}

test('events over several days: kept while the last day is ahead, with a note', () => {
	// Arrange
	const cfg = { type: 'json', mapping: { title: { path: 't' }, dateRange: { path: 'r' } } };
	const sample = JSON.stringify([
		{ t: 'running', r: '1. Mai 2031 – 30. Juni 2031' },
		{ t: 'over', r: '1. Mai 2031 – 2. Mai 2031' },
	]);
	// Act
	const rows = ST.run(cfg, sample, { now: Date.UTC(2031, 5, 1) }).rows;
	// Assert
	eq(
		rows.map((r) => [r.event.date, r.lastDay, r.dropped]),
		[
			['2031-05-01', '2031-06-30', ''],
			['2031-05-01', '2031-05-02', 'in the past'],
		],
	);
	ok(
		rows[0].notes.some((n) => n.indexOf('several days, to 2031-06-30') >= 0),
		rows[0].notes.join(' '),
	);
});

test('events over several days: an end after midnight stays on one day', () => {
	// Arrange
	const cfg = { type: 'json', mapping: { title: { path: 't' }, start: { path: 's' }, end: { path: 'e' } } };
	const sample = JSON.stringify([
		{ t: 'party', s: '2031-05-01T22:00:00+02:00', e: '2031-05-02T03:00:00+02:00' },
		{ t: 'fair', s: '2031-05-01T10:00:00+02:00', e: '2031-05-03T00:00:00+02:00' },
	]);
	// Act
	const rows = ST.run(cfg, sample, { now: Date.UTC(2031, 0, 1) }).rows;
	// Assert
	eq(
		rows.map((r) => r.lastDay),
		['', '2031-05-02'],
	);
});

test('formatFloat: like Go’s %v', () => {
	// Arrange
	const cases = [
		[1234567, '1.234567e+06'],
		[123456, '123456'],
		[1e6, '1e+06'],
		[1e21, '1e+21'],
		[0.5, '0.5'],
		[0.00001, '1e-05'],
		[0.0001, '0.0001'],
		[-3.5, '-3.5'],
		[100, '100'],
		[12.5, '12.5'],
	];
	// Act
	const got = cases.map((c) => I.formatFloat(c[0]));
	// Assert
	eq(
		got,
		cases.map((c) => c[1]),
	);
});

test('JSON numbers keep their text, as the core keeps them (UseNumber)', () => {
	// Arrange
	const v = I.parseJSONKeepNumbers(
		'{"id":1234567,"big":9007199254740993,"price":12.5,"neg":-3,"tiny":0.00001,"huge":1e21,"on":1,"off":0,"inf":1e400,"list":[1,2.50]}',
	);
	// Act
	const strs = ['id', 'big', 'price', 'neg', 'tiny', 'huge', 'list'].map((p) => I.getString(v, p));
	// Assert
	eq(strs, ['1234567', '9007199254740993', '12.5', '-3', '0.00001', '1e21', '[1 2.50]']);
	eq([I.getFloat(v, 'price'), I.getFloat(v, 'neg'), I.getFloat(v, 'id')], [12.5, -3, 1234567]);
	eq([I.getBool(v, 'on'), I.getBool(v, 'off'), I.getBool(v, 'neg'), I.getBool(v, 'inf')], [true, false, true, false]);
	eq(I.getString(v, 'id.x'), '');
	eq(JSON.stringify(v.big), '9007199254740993');
});

test('regex: \\s is ASCII whitespace only, as in Go', () => {
	eq(match('a\\sb', 'a b a b'), 'a b');
	eq(match('[\\S]+', ' x'), ' x');
});

test('regex: the value group, joined groups, whole match', () => {
	eq(match('(?P<value>\\d+) Uhr', 'um 19 Uhr'), '19');
	eq(match('(?<value>\\d+)', 'x 7'), '7');
	eq(match('(\\d+)\\s*€|Eintritt (frei)', 'Eintritt frei'), 'frei');
	eq(match('(\\d+)\\.(\\d+)', '19.30'), '19 30');
	eq(match('\\d+', 'a 42 b'), '42');
	eq(match('(?P<value>x)?y', 'y'), '');
});

test('regex: what Go rejects', () => {
	eq(
		[
			'a(?=b)',
			'a(?!b)',
			'(?<=a)b',
			'(a)\\1',
			'a**',
			'a{2}{3}',
			'x{2,1}',
			'a{1001}',
			'\\8',
			'[z-a]',
			'(?P<x>a)(?P<x>b)',
			'\\Z',
			'(',
			'[[:nope:]]',
		].map(errorKind),
		['go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go'],
	);
});

test('regex: Go syntax JavaScript writes differently', () => {
	eq(match('[[:upper:]][[:lower:]]+', 'x Beginn'), 'Beginn');
	eq(match('[[:^digit:]]+', '12ab3'), 'ab');
	eq(match('\\x{42}\\x43', 'ABCD'), 'BC');
	eq(match('\\101\\0', 'A\u0000'), 'A\u0000');
	eq(match('\\Q.*\\E+', 'a.**.*b'), '.**');
	eq(match('a{', 'xa{'), 'a{');
	eq(match('a{,2}', 'a{,2}'), 'a{,2}');
	eq(match('[]a]+', ']a]b'), ']a]');
	eq(match('[a-]+', 'x-a-'), '-a-');
	eq(match('\\pL+', '12Ärger'), 'Ärger');
	eq(match('\\p{Greek}+', 'abc αβγ'), 'αβγ');
	eq(match('x\\z', 'x\nx'), 'x');
	eq(match('^b', 'a\nb'), '');
	eq(match('(?m)^b', 'a\nb'), 'b');
	eq(match('a.c', 'a\rc a\nc'), 'a\rc');
	eq(match('(?s)a.c', 'a\nc'), 'a\nc');
	eq(match('(?U)a+', 'aaa'), 'a');
	eq(match('(?U)a+?', 'aaa'), 'aaa');
	eq(match('\\-\\/\\"\\ ', '-/" '), '-/" ');
});

test('regex: flags in the middle of a pattern', () => {
	eq(match('Uhr(?i)ENDE', 'Uhrende'), 'Uhrende');
	eq(match('UHR(?i)x', 'uhrx'), '');
	eq(match('a(?i)b|c', 'C'), 'C');
	eq(match('(?i:a)b', 'Ab AB'), 'Ab');
	eq(match('(?i)straße', 'STRASSE Straße'), 'Straße');
});

test('time: layouts', () => {
	eq(parse('2 Jan 2006 15:04', '21 Nov 2031 19:00'), '2031-11-21 19:00');
	eq(parse('2006-01-02T15:04:05Z07:00', '2031-06-01T10:00:00+02:00'), '2031-06-01 10:00');
	eq(parse('2006-01-02T15:04:05Z07:00', '2031-06-01T08:00:00Z'), '2031-06-01 10:00');
	eq(parse('2006-01-02T15:04:05Z07:00', '2031-06-01T10:00:00.123+02:00'), '2031-06-01 10:00');
	eq(parse('15:04 2.1.2006', '9:30 1.2.2031'), '2031-02-01 09:30');
	eq(parse('Monday, January _2 2006 3:04PM', 'Friday, December  5 2031 7:15PM'), '2031-12-05 19:15');
	eq(parse('02.01.2006 15:04:05,000', '01.02.2031 10:00:00,250'), '2031-02-01 10:00');
	eq(parse('2006-002', '2031-060'), '2031-03-01 00:00');
	eq(parse('Mon, 02 Jan 2006 15:04:05 MST', 'Mon, 01 Dec 2031 19:30:00 CET'), '2031-12-01 19:30');
	eq(parse('Mon, 02 Jan 2006 15:04:05 MST', 'Mon, 01 Dec 2031 19:30:00 EST'), '2031-12-01 20:30');
	eq(parse('Mon, 02 Jan 2006 15:04:05 MST', 'Mon, 01 Dec 2031 19:30:00 GMT+2'), '2031-12-01 20:30');
});

test('time: what Go refuses', () => {
	const bad = [
		['2.1.2006', '30.2.2031'],
		['15:04', '24:00'],
		['02.01.2006', '1.2.2031'],
		['Mon 2.1.2006', 'Mo 1.2.2031'],
		['2006-01-02', '2031-01-02 x'],
		['2006-01-02T15:04:05Z07:00', '2031-06-01T10:00:00'],
	];
	bad.forEach(([layout, value]) => ok(I.parseLayout(layout, value).error, `${layout} / ${value} should fail`));
});

test('time: Go’s choice in the DST gap and overlap', () => {
	eq(I.localParts(I.wallToInstant({ year: 2031, month: 3, day: 30, hour: 2, min: 30, sec: 0 }, TZ), TZ), [
		'2031-03-30',
		'03:30',
	]);
	const second = I.wallToInstant({ year: 2031, month: 10, day: 26, hour: 2, min: 30, sec: 0 }, TZ);
	eq(new Date(second).toISOString(), '2031-10-26T01:30:00.000Z');
});

test('time: the year of a date without one', () => {
	const now = Date.UTC(2031, 11, 15, 11, 0);
	const year = (value, layout) => {
		const p = I.parseLayout(layout || '2.1.', value);
		return I.localParts(I.inferYear(p, TZ, now), TZ)[0];
	};
	eq(year('12.1.'), '2032-01-12');
	eq(year('20.11.'), '2031-11-20');
	eq(year('10.11.'), '2032-11-10');
	// Go: time.Date(2031, 2, 29) is 1 March, a year later 1 March 2032
	eq(year('29.2.'), '2032-03-01');
});

test('time: German month names', () => {
	eq(I.germanMonthsToEnglish('3. März 2031, 1 Dezember, 2 Okt. 2031, Mai'), '3. Mar 2031, 1 Dec, 2 Oct 2031, May');
});

test('text: entities the way Go decodes them', () => {
	eq(
		I.unescapeHTML('&amp; &amp &#150; &#x1F600; &auml; &notit; &unknown; &#0; &#xD800;'),
		'& & – 😀 ä ¬it; &unknown; � �',
	);
	eq(I.cleanText('  <b>Lesung</b>&nbsp;&amp;­ Ge​spräch \n '), 'Lesung & Gespräch');
});

test('text: description truncated at 1200 characters', () => {
	const long = 'Wörter über Äpfel '.repeat(100);
	const got = I.cleanMultiline(long);
	ok(got.endsWith(' …'), 'ends with …');
	ok(Array.from(got).length <= 1202, 'at most 1200 characters and “ …”');
});

test('selectors: what the core’s htmlsel accepts', () => {
	['div', '#a .b', 'ul > li:nth-of-type(2)', 'a[href*=detail]', '[data-x="1"]', 'p:first-of-type', '*'].forEach((s) =>
		I.parseSelector(s),
	);
	['div, p', 'a + b', 'li:hover', 'li:nth-of-type(2n)', '> a', 'a >', '[', '.', ''].forEach((s) => {
		let failed = false;
		try {
			I.parseSelector(s);
		} catch {
			failed = true;
		}
		ok(failed, `“${s}” should be refused`);
	});
});

test('run: past events and daysAhead are reported as dropped', () => {
	// Arrange
	const cfg = { type: 'json', daysAhead: 10, mapping: { title: { path: 't' }, date: { path: 'd' } } };
	const sample = JSON.stringify([
		{ t: 'old', d: '2031-01-01' },
		{ t: 'soon', d: '2031-03-05' },
		{ t: 'later', d: '2031-04-01' },
	]);
	// Act
	const r = ST.run(cfg, sample, { now: Date.UTC(2031, 2, 1, 12) });
	// Assert
	eq(r.error, '');
	eq(
		r.rows.map((x) => x.dropped),
		['in the past', '', 'after daysAhead (2031-03-11)'],
	);
});

test('run: a regex that is invalid in Go fails the source, like the core (core #227)', () => {
	// Arrange
	const bad = [
		{ type: 'json', mapping: { title: { path: 't', regex: 'a(?=b)' } } },
		{ type: 'json', mapping: { title: { path: 't' }, price: { doorPath: 'p', doorRegex: '(' } } },
		{ type: 'json', mapping: { title: { path: 't' } }, include: [{ field: 'title', regex: '[' }] },
	];
	// Act and assert: also when no item reaches the rule
	bad.forEach((cfg) => {
		const r = ST.run(cfg, '[]', { now: Date.UTC(2031, 0, 1) });
		ok(r.error !== '', `${JSON.stringify(cfg)} gave no error`);
	});
});

test('run: notes for values the mapping can’t read', () => {
	const cfg = { type: 'json', mapping: { title: { path: 't', regex: 'x' }, start: { path: 'd', format: '2.1.2006' } } };
	const r = ST.run(cfg, '[{"t":"x","d":"morgen"}]', { now: Date.UTC(2031, 0, 1) });
	eq(r.rows[0].event.title, 'x');
	ok(
		r.rows[0].notes.some((n) => /^start: “morgen” matches none of the formats “2.1.2006”/.test(n)),
		'format note',
	);
});

test('run: iCalendar dates outside the fetch window are reported', () => {
	const ics =
		'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART:20310601T100000Z\r\nSUMMARY:Weit weg\r\nRRULE:FREQ=WEEKLY\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
	const r = ST.run({ type: 'ical', daysAhead: 30 }, ics, { now: Date.UTC(2031, 0, 1) });
	eq(r.rows.length, 1);
	ok(/outside the iCalendar fetch window/.test(r.rows[0].dropped), r.rows[0].dropped);
	ok(/RRULE:FREQ=WEEKLY/.test(r.rows[0].notes[0]), 'RRULE note');
});

test('run: presets are expanded like the core does', () => {
	// Arrange
	const preset = {
		name: 'p',
		params: { host: { required: true }, lang: { default: 'de' } },
		source: {
			type: 'json',
			url: 'https://{host}/api?l={lang}',
			itemsPath: 'items',
			mapping: { title: { path: 'name' }, date: { path: 'day' } },
			categoryMap: { A: 'B' },
		},
	};
	const file = {
		preset: 'p',
		params: { host: 'example.org' },
		mapping: { title: { regex: '^(\\w+)' } },
		categoryMap: { C: 'D' },
	};
	// Act
	const cfg = ST.expandPreset(file, preset);
	const r = ST.run(file, '{"items":[{"name":"Hallo Welt","day":"2031-02-02"}]}', {
		presets: { p: preset },
		now: Date.UTC(2031, 0, 1),
	});
	// Assert
	eq(cfg.url, 'https://example.org/api?l=de');
	eq(cfg.mapping.title, { path: 'name', regex: '^(\\w+)' });
	eq(cfg.categoryMap, { A: 'B', C: 'D' });
	eq(r.rows[0].event.title, 'Hallo');
	eq(ST.run({ preset: 'p' }, '[]', { presets: { p: preset } }).error, 'preset “p”: missing parameter(s) host.');
});

test('run: errors for samples the core can’t read', () => {
	eq(
		ST.run({ type: 'html', itemSelector: 'li' }, '<p>x</p>').error,
		'itemSelector “li” matched nothing in the sample.',
	);
	ok(ST.run({ type: 'json' }, '{').error.startsWith('parse json:'), 'json');
	ok(ST.run({ type: 'rss' }, '<rss>').error.startsWith('parse rss:'), 'rss');
	ok(ST.run({ type: 'wcs' }, '').error, 'wcs');
	ok(ST.run({ type: 'openlitfass' }, '').error, 'openlitfass');
});

test('safeURL: links with userinfo are dropped, as in the core (#132)', () => {
	// Arrange
	const cases = [
		['https://user:pw@example.org/x', false, ''],
		['http://user@example.org/', false, ''],
		['https://@example.org/', false, ''],
		['https://example.org/a@b', false, 'https://example.org/a@b'],
		['https://example.org/?mail=a@b', false, 'https://example.org/?mail=a@b'],
		['mailto:a@example.org', true, 'mailto:a@example.org'],
	];
	// Act
	const got = cases.map((c) => I.safeURL(c[0], c[1]));
	// Assert
	eq(
		got,
		cases.map((c) => c[2]),
	);
});

test('goParseFloat: like strconv.ParseFloat, Inf and NaN as NaN', () => {
	// Arrange: results of strconv.ParseFloat in Go 1.27, 'NaN' where it fails.
	const cases = [
		['1_0', '10'],
		['1_0.5', '10.5'],
		['1__0', 'NaN'],
		['_1', 'NaN'],
		['1_', 'NaN'],
		['1_.5', 'NaN'],
		['1._5', 'NaN'],
		['1e1_0', '10000000000'],
		['1_e5', 'NaN'],
		['0x1p4', '16'],
		['0x1P4', '16'],
		['0x1', 'NaN'],
		['0x_1p0', '1'],
		['0x1_0p0', '16'],
		['0x.8p1', '1'],
		['0X1.8p-1', '0.75'],
		['0x1.p0', '1'],
		['0x_.8p1', 'NaN'],
		['0x1p_4', 'NaN'],
		['0x1.00000000000008p0', '1'],
		['0x1.000000000000080000001p0', '1.0000000000000002'],
		['0x1.00000000000018p0', '1.0000000000000004'],
		['0x1fffffffffffffffp0', String(2 ** 61)],
		['+5', '5'],
		['-.5', '-0.5'],
		['5.', '5'],
		['.', 'NaN'],
		['', 'NaN'],
		['1e5', '100000'],
		['1E+1', '10'],
		['5.e1', '50'],
		['1e', 'NaN'],
		['inf', 'NaN'],
		['Infinity', 'NaN'],
		['nan', 'NaN'],
		[' 1', 'NaN'],
		['1 ', 'NaN'],
		['1e400', 'Infinity'],
		['1e-400', '0'],
		['0x1p-2000', '0'],
		['0x0p99999', '0'],
		['0b1', 'NaN'],
		['0o7', 'NaN'],
		['١', 'NaN'],
	];
	// Act
	const got = cases.map((c) => String(I.goParseFloat(c[0])));
	// Assert
	eq(
		got,
		cases.map((c) => c[1]),
	);
});

test('parseGeo: like sources.parseGeo, also hex and every invalid form', () => {
	// Arrange
	const cases = [
		['52.553;13.462', [52.553, 13.462]],
		[' 52.5 ; 13.4 ', [52.5, 13.4]],
		['-90;180', [-90, 180]],
		['90;-180', [90, -180]],
		['+5.25e1;-1.34E1', [52.5, -13.4]],
		['0x1.ap5;0x1.ap3', [52, 13]],
		['5_2.5;1_3.4', [52.5, 13.4]],
		['0;13', [0, 13]],
		['0x1p-2000;13', [0, 13]],
		['90.01;13', null],
		['-90.01;13', null],
		['52;180.5', null],
		['52;-180.5', null],
		['north;east', null],
		['52.5,13.4', null],
		['0;0', null],
		['-0;0.0', null],
		['52.5', null],
		['52.5;', null],
		[';13', null],
		['', null],
		['52.5;13.4;1', null],
		['NaN;13', null],
		['52;Inf', null],
		['1e400;13', null],
		['52_;13', null],
		['0x34;13', null],
		['52.5\\;13.4', null],
	];
	// Act
	const got = cases.map((c) => I.parseGeo(c[0]));
	// Assert
	eq(
		got,
		cases.map((c) => c[1]),
	);
});

test('resolveCoords: like mapping.resolveCoords, digit separators but no hex', () => {
	// Arrange: inputs as resolveString gives them, results of the core.
	const cases = [
		[
			['52.5', '13.4'],
			[52.5, 13.4],
		],
		[
			[' 5_2.5 ', '1_3'],
			[52.5, 13],
		],
		[
			['5.25e0_1', '-1_3.4'],
			[52.5, -13.4],
		],
		[['1_0', '1e1_0'], null],
		[['1__0', '13'], null],
		[['_1', '13'], null],
		[['1_', '13'], null],
		[['1_.5', '13'], null],
		[['1._5', '13'], null],
		[['1_e1', '13'], null],
		[['0x1p4', '13'], null],
		[['52', '13X'], null],
		[['NaN', '13'], null],
		[['52', 'Inf'], null],
		[['1e400', '13'], null],
		[['', '13'], null],
		[['0', '0'], null],
		[['-0', '0_0'], null],
		[['90.01', '13'], null],
		[['52', '-180.5'], null],
	];
	// Act
	const got = cases.map((c) => I.resolveCoords(c[0][0], c[0][1]));
	// Assert
	eq(
		got,
		cases.map((c) => c[1]),
	);
});

test('run: iCalendar GEO gives the coordinates, an invalid GEO a note', () => {
	// Arrange
	const ics =
		'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:a\r\nDTSTART:20310601T100000Z\r\nSUMMARY:Mit\r\nLOCATION:Kiez\r\nGEO:52.553;13.462\r\nEND:VEVENT\r\n' +
		'BEGIN:VEVENT\r\nUID:b\r\nDTSTART:20310601T100000Z\r\nSUMMARY:Kaputt\r\nGEO:0;0\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
	// Act
	const r = ST.run({ type: 'ical' }, ics, { now: Date.UTC(2031, 0, 1) });
	// Assert
	eq(
		r.rows.map((row) => [row.event.location.lat, row.event.location.lng]),
		[
			[52.553, 13.462],
			[undefined, undefined],
		],
	);
	eq(r.rows[0].notes, []);
	ok(
		r.rows[1].notes.some((n) => n.includes('GEO:0;0')),
		JSON.stringify(r.rows[1].notes),
	);
});

test('a source with authEnv: the test mode says it never uses credentials', () => {
	// Arrange
	const cfg = {
		type: 'json',
		url: 'https://example.org/feed',
		authEnv: 'OL_AUTH_X',
		mapping: { title: { path: 't' } },
	};
	// Act
	const r = ST.run(cfg, '[{"t":"x"}]', { now: Date.UTC(2031, 0, 1) });
	// Assert
	ok(
		r.warnings.some((w) => w.includes('OL_AUTH_X') && w.includes('never uses credentials')),
		JSON.stringify(r.warnings),
	);
});

/* instance.json form: the serve limits (bounds and defaults are the core's,
   tests/instance/limits.json is checked against the core by the parity tests) */
const LIMITS = window.INSTANCE_LIMITS || [];

test('serve limits: the form knows every limit of the core and nothing else', () => {
	// Arrange
	const want = LIMITS.map((l) => l.key).sort();
	// Act
	const got = SERVE_LIMITS.map((l) => l.key).sort();
	// Assert
	ok(want.length === 9, `limits.json has ${want.length} limits`);
	eq(got, want);
});

test('serve limits: bounds and defaults of the form are those of the core', () => {
	// Arrange
	const byKey = {};
	LIMITS.forEach((l) => {
		byKey[l.key] = l;
	});
	// Act and assert
	SERVE_LIMITS.forEach((l) => {
		const c = byKey[l.key];
		eq([l.min, l.max, l.def], [c.min, c.max, c.default]);
	});
});

test('serve limits: validation accepts the bounds and rejects values outside them', () => {
	// Arrange and act
	SERVE_LIMITS.forEach((l) => {
		const problems = (v) => instanceSpec.validate({ name: 'x', [l.key]: v }).filter((p) => p.indexOf(l.label) === 0);
		// Assert
		eq(problems(l.min), []);
		eq(problems(l.max), []);
		ok(problems(l.min - 1).length === 1, `${l.key}: ${l.min - 1} accepted`);
		ok(problems(l.max + 1).length === 1, `${l.key}: ${l.max + 1} accepted`);
		ok(problems(1.5).length === 1, `${l.key}: 1.5 accepted`);
	});
});

test('log client addresses: truncated, full and off are valid, other values are not', () => {
	// Arrange
	const problems = (v) =>
		instanceSpec.validate({ name: 'x', logClientIp: v }).filter((p) => p.indexOf('Log client addresses') === 0);
	// Act and assert
	['truncated', 'full', 'off'].forEach((v) => eq(problems(v), []));
	ok(problems('some').length === 1, 'some accepted');
});

/* The languages are those tests/instance/languages.json lists, checked
   against the core by the parity tests. */
const LANGUAGES = window.INSTANCE_LANGUAGES || {};
const languageProblems = (fields) =>
	instanceSpec
		.validate(Object.assign({ name: 'x' }, fields))
		.filter((p) => p.indexOf('Language') === 0 || p.indexOf('Further languages') === 0);

test('languages: the form offers the interface languages and default of the core', () => {
	// Act and assert
	eq(languages.shipped, LANGUAGES.interface);
	eq(languages.default, LANGUAGES.default);
});

test('languages: validation takes the language tags the core takes', () => {
	// Act and assert
	LANGUAGES.validTags.forEach((v) => eq(languageProblems({ language: v }), []));
	LANGUAGES.invalidTags.forEach((v) => ok(languageProblems({ language: v }).length === 1, `${v} accepted`));
});

test('languages: further languages must have texts and differ from the language', () => {
	// Act and assert
	eq(languageProblems({ language: 'de', languages: ['en'] }), []);
	eq(languageProblems({ languages: ['de'] }), []);
	eq(languageProblems({ language: 'de-AT', languages: ['de'] }).length, 1);
	eq(languageProblems({ languages: ['en'] }).length, 1);
	eq(languageProblems({ languages: ['fr'] }).length, 1);
	eq(languageProblems({ language: 'fr', languages: ['de', 'de'] }).length, 1);
});

/* The values are those tests/instance/parity_test.go checks against the core. */
/** @type {[string, string, string[]][]} */ ([
	['logFormat', 'Log format', ['text', 'json']],
	['logLevel', 'Log level', ['debug', 'info', 'warn', 'error']],
]).forEach(([key, label, values]) => {
	test(`${label.toLowerCase()}: the form offers the values of the core and validates them`, () => {
		// Arrange
		const problems = (v) => instanceSpec.validate({ name: 'x', [key]: v }).filter((p) => p.indexOf(`${label} `) === 0);
		// Act and assert
		eq(logChoices[key], values);
		values.forEach((v) => eq(problems(v), []));
		ok(problems('loud').length === 1, 'loud accepted');
		eq(problems(` ${values[1].toUpperCase()}`), []);
	});
});
