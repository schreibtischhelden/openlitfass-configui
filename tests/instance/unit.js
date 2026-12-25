/* Unit tests of the instance.json form (kinds/instance/). */
import { languages, logChoices, SERVE_LIMITS } from '../../site/assets/kinds/instance/fields.js';
import { spec as instanceSpec } from '../../site/assets/kinds/instance/page.js';
import { eq, ok, test } from '../sourcetest/harness.js';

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
