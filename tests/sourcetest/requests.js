/* Unit tests of the "Several requests" part of the source page (site/assets/kinds/source/requests.js):
   the checks of steps and forEach and the form of the collect rules. */
import { requests as R } from '../../site/assets/kinds/source/requests.js';
import { eq, ok, test } from './harness.js';

const widget = () => ({
	url: 'https://example.org/items',
	steps: [
		{
			url: 'https://example.org/search?from={today}&to={until}',
			collect: { ids: { selector: '[data-idents]', attr: 'data-idents', split: ',' } },
		},
	],
	forEach: { var: 'ids', param: 'object[]', batch: 100 },
});

const has = (problems, part) =>
	ok(
		problems.some((p) => p.indexOf(part) >= 0),
		`missing “${part}” in ${JSON.stringify(problems)}`,
	);

test('requests: a multi-step source has no problems', () => {
	eq(R.problems(widget()), []);
});

test('requests: a single request with {today} has no problems', () => {
	eq(R.problems({ url: 'https://example.org/?from={today}' }), []);
});

test('requests: what the core rejects in a step', () => {
	// Arrange
	const source = {
		url: 'https://example.org',
		steps: [
			{ url: 'https://example.org', collect: {} },
			{ type: 'xml', collect: { months: { selector: 'a' } } },
			{ type: 'json', url: 'ftp://example.org', collect: { id: { selector: 'a', regex: '(?=x)' } } },
			{ url: 'https://example.org', collect: { link: { path: 'a' } } },
		],
	};
	// Act
	const p = R.problems(source);
	// Assert
	has(p, 'Step 1: it needs at least one variable.');
	has(p, 'Step 2: unknown step type “xml”.');
	has(p, 'Step 2: the URL is required.');
	has(p, 'Step 2: “months” is built in');
	has(p, 'Step 3: the URL must start with https://');
	has(p, 'Step 3: variable “id”: the path is required.');
	has(p, 'Step 3: variable “id”: invalid regex');
	has(p, 'Step 4: variable “link”: the selector is required.');
});

test('requests: a variable is known only after its step', () => {
	// Arrange
	const source = {
		url: 'https://example.org/{b}',
		steps: [
			{ url: 'https://example.org/{b}', collect: { a: { selector: 'a' } } },
			{ url: '{a}', collect: { b: { selector: 'a' } } },
		],
	};
	// Act, Assert
	eq(R.problems(source), ['Step 1 URL: unknown placeholder {b}.']);
});

test('requests: forEach needs a collected variable and a place for the value', () => {
	const source = widget();
	source.forEach = /** @type {typeof source.forEach} */ ({ var: 'other' });
	const p = R.problems(source);
	has(p, 'no step collects “other”');
	has(p, 'the URL needs {item}');
	has(R.problems({ url: 'https://example.org', forEach: { param: 'x' } }), 'give the variable');
});

test('requests: forEach months', () => {
	eq(R.problems({ url: 'https://example.org/{year}-{month2}', forEach: { var: 'months' } }), []);
	eq(R.problems({ url: 'https://example.org/?m={item}', forEach: { var: 'months' } }), []);
	has(R.problems({ url: 'https://example.org', forEach: { var: 'months' } }), '{year} or {item}');
	has(
		R.problems({ url: 'https://example.org/{year}', forEach: { var: 'months', param: 'm' } }),
		'unknown placeholder {year}',
	);
});

test('requests: collect rules keep unknown keys and their order', () => {
	// Arrange
	const collect = { z: { selector: 'a', extra: true }, a: { path: 'x.*', split: ' ' } };
	// Act
	const got = R.collectMap(R.collectRules(collect));
	// Assert
	eq(JSON.stringify(got), JSON.stringify(collect));
});
