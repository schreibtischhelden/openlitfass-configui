/* Unit tests of the test mode's sources (sourcetest/htmlsel/, sources/ and
   strconv.js): selectors, iCalendar and coordinates. */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;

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

test('run: iCalendar dates outside the fetch window are reported', () => {
	const ics =
		'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTART:20310601T100000Z\r\nSUMMARY:Weit weg\r\nRRULE:FREQ=WEEKLY\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
	const r = ST.run({ type: 'ical', daysAhead: 30 }, ics, { now: Date.UTC(2031, 0, 1) });
	eq(r.rows.length, 1);
	ok(/outside the iCalendar fetch window/.test(r.rows[0].dropped), r.rows[0].dropped);
	ok(/RRULE:FREQ=WEEKLY/.test(r.rows[0].notes[0]), 'RRULE note');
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
