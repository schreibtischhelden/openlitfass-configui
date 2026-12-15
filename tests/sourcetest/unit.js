/* Unit tests of site/assets/sourcetest.js: the parts where Go and
   JavaScript differ, and what the parity tests can't cover because it
   depends on the current date. */
(function () {
	'use strict';

	const { test, eq, ok } = window.T;
	const ST = window.OLSourceTest;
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

	test('formatFloat: like Go’s %v', () => {
		// Arrange
		const cases = [[1234567, '1.234567e+06'], [123456, '123456'], [1e6, '1e+06'], [1e21, '1e+21'], [0.5, '0.5'], [0.00001, '1e-05'], [0.0001, '0.0001'], [-3.5, '-3.5'], [100, '100'], [12.5, '12.5']];
		// Act
		const got = cases.map((c) => I.formatFloat(c[0]));
		// Assert
		eq(got, cases.map((c) => c[1]));
	});

	test('JSON numbers keep their text, as the core keeps them (UseNumber)', () => {
		// Arrange
		const v = I.parseJSONKeepNumbers('{"id":1234567,"big":9007199254740993,"price":12.5,"neg":-3,"tiny":0.00001,"huge":1e21,"on":1,"off":0,"inf":1e400,"list":[1,2.50]}');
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
		eq(['a(?=b)', 'a(?!b)', '(?<=a)b', '(a)\\1', 'a**', 'a{2}{3}', 'x{2,1}', 'a{1001}', '\\8', '[z-a]', '(?P<x>a)(?P<x>b)', '\\Z', '(', '[[:nope:]]'].map(errorKind),
			['go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go', 'go']);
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
		const bad = [['2.1.2006', '30.2.2031'], ['15:04', '24:00'], ['02.01.2006', '1.2.2031'], ['Mon 2.1.2006', 'Mo 1.2.2031'], ['2006-01-02', '2031-01-02 x'], ['2006-01-02T15:04:05Z07:00', '2031-06-01T10:00:00']];
		bad.forEach(([layout, value]) => ok(I.parseLayout(layout, value).error, layout + ' / ' + value + ' should fail'));
	});

	test('time: Go’s choice in the DST gap and overlap', () => {
		eq(I.localParts(I.wallToInstant({ year: 2031, month: 3, day: 30, hour: 2, min: 30, sec: 0 }, TZ), TZ), ['2031-03-30', '03:30']);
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
		eq(I.unescapeHTML('&amp; &amp &#150; &#x1F600; &auml; &notit; &unknown; &#0; &#xD800;'), '& & – 😀 ä ¬it; &unknown; � �');
		eq(I.cleanText('  <b>Lesung</b>&nbsp;&amp;­ Ge​spräch \n '), 'Lesung & Gespräch');
	});

	test('text: description truncated at 1200 characters', () => {
		const long = ('Wörter über Äpfel ').repeat(100);
		const got = I.cleanMultiline(long);
		ok(got.endsWith(' …'), 'ends with …');
		ok(Array.from(got).length <= 1202, 'at most 1200 characters and “ …”');
	});

	test('selectors: what the core’s htmlsel accepts', () => {
		['div', '#a .b', 'ul > li:nth-of-type(2)', 'a[href*=detail]', '[data-x="1"]', 'p:first-of-type', '*'].forEach((s) => I.parseSelector(s));
		['div, p', 'a + b', 'li:hover', 'li:nth-of-type(2n)', '> a', 'a >', '[', '.', ''].forEach((s) => {
			let failed = false;
			try {
				I.parseSelector(s);
			} catch (e) {
				failed = true;
			}
			ok(failed, '“' + s + '” should be refused');
		});
	});

	test('run: past events and daysAhead are reported as dropped', () => {
		// Arrange
		const cfg = { type: 'json', daysAhead: 10, mapping: { title: { path: 't' }, date: { path: 'd' } } };
		const sample = JSON.stringify([{ t: 'old', d: '2031-01-01' }, { t: 'soon', d: '2031-03-05' }, { t: 'later', d: '2031-04-01' }]);
		// Act
		const r = ST.run(cfg, sample, { now: Date.UTC(2031, 2, 1, 12) });
		// Assert
		eq(r.error, '');
		eq(r.rows.map((x) => x.dropped), ['in the past', '', 'after daysAhead (2031-03-11)']);
	});

	test('run: notes for values the mapping can’t read', () => {
		const cfg = { type: 'json', mapping: { title: { path: 't', regex: 'a(?=b)' }, start: { path: 'd', format: '2.1.2006' } } };
		const r = ST.run(cfg, '[{"t":"x","d":"morgen"}]', { now: Date.UTC(2031, 0, 1) });
		eq(r.rows[0].event.title, 'x');
		ok(r.rows[0].notes.some((n) => /^title: the regex is invalid in Go/.test(n)), 'regex note');
		ok(r.rows[0].notes.some((n) => /^start: “morgen” matches none of the formats “2.1.2006”/.test(n)), 'format note');
	});

	test('run: iCalendar dates outside the fetch window are reported', () => {
		const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART:20310601T100000Z\r\nSUMMARY:Weit weg\r\nRRULE:FREQ=WEEKLY\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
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
			source: { type: 'json', url: 'https://{host}/api?l={lang}', itemsPath: 'items', mapping: { title: { path: 'name' }, date: { path: 'day' } }, categoryMap: { A: 'B' } },
		};
		const file = { preset: 'p', params: { host: 'example.org' }, mapping: { title: { regex: '^(\\w+)' } }, categoryMap: { C: 'D' } };
		// Act
		const cfg = ST.expandPreset(file, preset);
		const r = ST.run(file, '{"items":[{"name":"Hallo Welt","day":"2031-02-02"}]}', { presets: { p: preset }, now: Date.UTC(2031, 0, 1) });
		// Assert
		eq(cfg.url, 'https://example.org/api?l=de');
		eq(cfg.mapping.title, { path: 'name', regex: '^(\\w+)' });
		eq(cfg.categoryMap, { A: 'B', C: 'D' });
		eq(r.rows[0].event.title, 'Hallo');
		eq(ST.run({ preset: 'p' }, '[]', { presets: { p: preset } }).error, 'preset “p”: missing parameter(s) host.');
	});

	test('run: errors for samples the core can’t read', () => {
		eq(ST.run({ type: 'html', itemSelector: 'li' }, '<p>x</p>').error, 'itemSelector “li” matched nothing in the sample.');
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
		eq(got, cases.map((c) => c[2]));
	});

	test('a source with authEnv: the test mode says it never uses credentials', () => {
		// Arrange
		const cfg = { type: 'json', url: 'https://example.org/feed', authEnv: 'OL_AUTH_X', mapping: { title: { path: 't' } } };
		// Act
		const r = ST.run(cfg, '[{"t":"x"}]', { now: Date.UTC(2031, 0, 1) });
		// Assert
		ok(r.warnings.some((w) => w.includes('OL_AUTH_X') && w.includes('never uses credentials')), JSON.stringify(r.warnings));
	});
})();
