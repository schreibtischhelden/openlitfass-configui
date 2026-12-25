/* Unit tests of the test mode's regexps (sourcetest/regexp/): RE2 as Go reads it. */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;

function match(pattern, s) {
	const rx = I.goRegexp(pattern);
	if (rx.error) throw rx.error;
	return I.regexValue(rx, s);
}

function errorKind(pattern) {
	const rx = I.goRegexp(pattern);
	return rx.error ? rx.error.kind : '';
}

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
