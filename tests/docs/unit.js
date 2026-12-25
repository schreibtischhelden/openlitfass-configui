/* The docs check: its own tests on a fixture and, with the pages that
   scripts/test.sh takes from a docs checkout (window.DOCS_PAGES), the field
   reference of the docs against the schema. */
import { CORE_SCHEMA } from '../../site/assets/schema/core/0.16.0.js';
import { categories } from '../../site/assets/schema/fields/categories.js';
import { holidays } from '../../site/assets/schema/fields/holidays.js';
import { inbox } from '../../site/assets/schema/fields/inbox.js';
import { instance } from '../../site/assets/schema/fields/instance.js';
import { places } from '../../site/assets/schema/fields/places.js';
import { source } from '../../site/assets/schema/fields/source.js';
import { eq, ok, test } from '../sourcetest/harness.js';
import { docsProblems } from './check.js';
import * as F from './fixture.js';
import { EXCEPTIONS, PENDING, TABLES } from './list.js';

const ADDITIONS = { categories, holidays, inbox, instance, places, source };

/* the problems of the fixture with its page changed */
const problems = (from, to, additions = F.additions, pending = {}) =>
	docsProblems({ page: F.page.replace(from, to) }, { fixture: { node: F.node, additions } }, F.specs, F.exceptions, {
		fixture: pending,
	});

const pendingNames = Object.entries(PENDING).flatMap(([kind, keys]) =>
	Object.keys(keys).map((path) => `${kind}.${path}`),
);
const notice = pendingNames.length ? ` (pending until openlitfass-docs PR 121: ${pendingNames.join(', ')})` : '';

test('docs: a page that fits the schema has no problems', () => {
	eq(problems('', ''), []);
});

test('docs: a key that no row names is reported with page and table', () => {
	eq(problems('| `sitemap` | `false` | |\n', ''), ['page.md, “Keys”: the key `sitemap` is missing']);
});

test('docs: a row with a key the schema does not have is reported', () => {
	eq(problems('`items[].title`', '`items[].name`'), [
		'page.md, “Keys”: names the key `items.*.name`, which the schema does not have',
		'page.md, “Keys”: the key `items` is missing',
	]);
});

test('docs: a table that is gone is reported', () => {
	eq(problems('## Keys', '## Other'), ['page.md, “Keys”: no table with the column “Field” under this heading']);
});

test('docs: required, default and variable are compared for a migrated kind', () => {
	// Arrange
	const wrong = F.page
		.replace('| required |', '| – |')
		.replace('`items[].title` | required |', '`items[].title` | – |')
		.replace('`1m`', '`2m`')
		.replace('| `OL_DELAY` |', '| `OL_PAUSE` |');
	// Act
	const found = problems(F.page, wrong);
	// Assert
	eq(found, [
		'page.md, “Keys”: `name` is required in the schema',
		'page.md, “Keys”: `delaySeconds` has the default `60` in the schema',
		'page.md, “Keys”: `items.*.title` is required in the schema',
		'page.md, “Variables”: `delaySeconds` has OL_PAUSE, the schema has OL_DELAY',
	]);
});

test('docs: a variable that no table gives is reported', () => {
	eq(problems('| `OL_DELAY` | `instance.json` `delaySeconds` |\n', ''), [
		'fixture: no table gives OL_DELAY for `delaySeconds`',
	]);
});

test('docs: only the keys are compared before a kind is migrated', () => {
	eq(problems('| required |', '| `x` |', { ...F.additions, migrated: false }), []);
});

test('docs: an exception that is documented is reported', () => {
	eq(problems('| `sitemap` |', '| `sitemap`, `output` |'), [
		'fixture: the exception `output` is documented, remove it',
	]);
});

test('docs: a pending key or default passes while the docs lack it', () => {
	const row = '| `sitemap` | `false` | |\n';
	eq(problems(row, '', F.additions, { sitemap: null }), []);
	eq(problems('`1m`', '`2m`', F.additions, { delaySeconds: '2m' }), []);
});

test('docs: the variable of a pending key may be missing too', () => {
	const row = '| `OL_DELAY` | `instance.json` `delaySeconds` |\n';
	eq(problems(row, '').length, 1);
	const outdated = F.page.replace(row, '').replace('`1m`', '`2m`');
	eq(problems(F.page, outdated, F.additions, { delaySeconds: '2m' }), []);
});

test('docs: a pending entry that the docs have is reported', () => {
	eq(problems('', '', F.additions, { sitemap: null, delaySeconds: '2m' }), [
		'fixture: `sitemap` is documented now, remove it from PENDING',
		'fixture: the docs no longer give `2m` for `delaySeconds`, remove it from PENDING',
	]);
});

if (window.DOCS_PAGES) {
	test(`docs: the field reference names the keys of the schema${notice}`, () => {
		const kinds = Object.fromEntries(
			Object.entries(ADDITIONS).map(([kind, additions]) => [kind, { node: CORE_SCHEMA[kind], additions }]),
		);
		const found = docsProblems(window.DOCS_PAGES, kinds, TABLES, EXCEPTIONS, PENDING);
		ok(!found.length, found.join('\n'));
	});
}
