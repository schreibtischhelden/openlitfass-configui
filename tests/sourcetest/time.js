/* Unit tests of the test mode's time layouts and zones (sourcetest/time/). */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;
const TZ = 'Europe/Berlin';

function parse(layout, value) {
	const p = I.parseLayout(layout, value);
	if (p.error) return p.error;
	return I.localParts(I.toInstant(p, TZ), TZ).join(' ');
}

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
