/* Unit tests of the test mode's texts and links (sourcetest/html.js, textclean/). */
import * as ST from '../../site/assets/sourcetest.js';
import { eq, ok, test } from './harness.js';

const I = ST.internals;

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
