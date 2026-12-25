/* Unit tests of the "Several requests" part of the source page
   (site/assets/kinds/source/requests.js): the checks of steps, forEach and
   the placeholders of their URLs. */
import { requestProblems, variablesOf } from '../../site/assets/kinds/source/requests.js';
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

const pathsOf = (file) => requestProblems(file).map(({ path }) => path);
const textsOf = (file) => requestProblems(file).map(({ path, text }) => `${path}: ${text}`);

test('requests: a multi-step source and a single request with {today} have no problems', () => {
	eq(textsOf(widget()), []);
	eq(textsOf({ url: 'https://example.org/?from={today}' }), []);
});

test('requests: what the core rejects in a step stands at its field and blocks', () => {
	// Arrange
	const file = {
		url: 'https://example.org',
		steps: [
			{ url: 'https://example.org', collect: { months: { selector: 'a' } } },
			{ type: 'json', url: 'ftp://example.org', collect: { id: { selector: 'a', regex: '(?=x)' } } },
			{ url: 'https://example.org', collect: { link: { path: 'a' } } },
		],
	};
	// Act, Assert
	eq(pathsOf(file), [
		'steps[0].collect.months',
		'steps[1].url',
		'steps[1].collect.id.path',
		'steps[1].collect.id.regex',
		'steps[2].collect.link.selector',
	]);
	ok(requestProblems(file).every(({ blocks }) => blocks));
	eq(requestProblems(file)[0].ofName, true);
});

test('requests: a variable is known only after its step', () => {
	const file = {
		url: 'https://example.org/{b}',
		steps: [
			{ url: 'https://example.org/{b}', collect: { a: { selector: 'a' } } },
			{ url: '{a}', collect: { b: { selector: 'a' } } },
		],
	};
	eq(textsOf(file), ['steps[0].url: Remove {b} from “Step URL”: no earlier step collects it.']);
	eq(variablesOf(file), ['a', 'b']);
});

test('requests: forEach needs a collected variable and a place for the value', () => {
	eq(pathsOf({ ...widget(), forEach: { var: 'other' } }), ['forEach.var', 'forEach.param']);
	eq(pathsOf({ url: 'https://example.org', forEach: { param: 'x' } }), ['forEach.var']);
	eq(pathsOf({ ...widget(), url: 'https://example.org/{item}', forEach: { var: 'ids' } }), []);
});

test('requests: forEach months', () => {
	eq(textsOf({ url: 'https://example.org/{year}-{month2}', forEach: { var: 'months' } }), []);
	eq(textsOf({ url: 'https://example.org/?m={item}', forEach: { var: 'months' } }), []);
	ok(textsOf({ url: 'https://example.org', forEach: { var: 'months' } })[0].includes('{year} or {item}'));
	const withParam = { url: 'https://example.org/{year}', forEach: { var: 'months', param: 'm' } };
	ok(textsOf(withParam)[0].startsWith('url: Remove {year} from “URL”'));
});

test('requests: values of another type are left to the check of the types', () => {
	eq(textsOf({ url: 5, steps: 'x', forEach: [] }), []);
	eq(textsOf({ steps: [null, { collect: 'a' }] }), []);
});
