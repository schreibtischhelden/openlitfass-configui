/* Unit tests of the test mode's field mapping (sourcetest/mapping/, fmt.js). */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;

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

test('run: notes for values the mapping can’t read', () => {
	const cfg = { type: 'json', mapping: { title: { path: 't', regex: 'x' }, start: { path: 'd', format: '2.1.2006' } } };
	const r = ST.run(cfg, '[{"t":"x","d":"morgen"}]', { now: Date.UTC(2031, 0, 1) });
	eq(r.rows[0].event.title, 'x');
	ok(
		r.rows[0].notes.some((n) => /^start: “morgen” matches none of the formats “2.1.2006”/.test(n)),
		'format note',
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
