/* The versions of the schema (docs/schema.md): the list against the migration
   steps, the frozen versions, the field check of an older version and, with a
   core checkout, the current version against the format the core asks for. */
import * as CORE from '../../site/assets/corecheck.js';
import { versions as steps } from '../../site/assets/migrations.js';
import { resolve } from '../../site/assets/schema/resolve.js';
import { ADDITIONS, CURRENT, load, VERSIONS } from '../../site/assets/schema/versions.js';
import { texts } from '../../site/assets/texts/t.js';
import { eq, ok, test } from '../sourcetest/harness.js';
import { completenessProblems } from './completeness.js';
import * as F from './fixture.js';
import { widgetsOf } from './widgets.js';

const FROZEN = VERSIONS.filter((v) => v.id !== CURRENT);

test('versions: “none”, then one per migration step', () => {
	eq(
		VERSIONS.map((v) => v.id),
		['none', ...steps],
	);
	eq(CURRENT, steps.at(-1));
});

test('versions: an unknown version is refused', async () => {
	const error = await load('0.15.0').catch((e) => e);
	ok(error instanceof RangeError);
});

test('versions: “none” lacks the keys added since 0.15.x, and “de” is its language', async () => {
	// Arrange
	const current = await load(CURRENT);
	// Act
	const none = await load('none');
	// Assert
	const keys = (schema) => Object.keys(schema.root.fields);
	const added = (kind) => keys(current.schema(kind)).filter((key) => !keys(none.schema(kind)).includes(key));
	eq(added('instance').sort(), [
		'contentLanguage',
		'daysAhead',
		'defaultDuration',
		'durationExtra',
		'durationStep',
		'languages',
		'mapArea',
		'mapBorder',
		'mapMaxZoom',
		'mapMinZoom',
		'mapTiles',
		'schemaVersion',
		'showEstimatedEnd',
		'translations',
	]);
	eq(added('source').sort(), [
		'defaultDuration',
		'durationExtra',
		'durationStep',
		'hours',
		'language',
		'showEstimatedEnd',
		'translations',
	]);
	const targets = (loaded) => Object.keys(loaded.core.source.o.mapping.o);
	eq(
		targets(current)
			.filter((key) => !targets(none).includes(key))
			.sort(),
		['dateRange', 'duration', 'endDate', 'hours'],
	);
	eq(none.schema('instance').root.fields.language.default, 'de');
	eq(current.schema('instance').root.fields.language.default, 'en');
});

test('versions: overrides replace properties and keep the rest of an entry, at any depth', () => {
	// Arrange
	const overrides = {
		area: { fields: { lat: { min: 0 } } },
		name: { default: 'x' },
		steps: { item: { fields: { url: { default: 'y' } } } },
	};
	// Act
	const { root } = resolve('fixture', F.node, F.additions, overrides);
	// Assert
	const { url, note } = root.fields.steps.item.fields;
	eq([url.control, url.default, note.control], ['text', 'y', 'textarea']);
	const { lat, lng } = root.fields.area.fields;
	eq([lat.control, lat.min, lat.max, lng.control], ['number', 0, 90, 'number']);
	eq([root.fields.name.control, root.fields.name.default], ['text', 'x']);
	eq(Object.keys(root.fields), Object.keys(F.additions.fields));
});

test('versions: an older format resolves completely without the entries for keys it lacks', () => {
	// Arrange: the fixture without “pages” and “area.lng”
	const { pages: _pages, ...keys } = /** @type {{ o: Record<string, any> }} */ (F.node).o;
	const older = { o: { ...keys, area: { o: { lat: 'f' } } } };
	// Act
	const schema = resolve('fixture', older, F.additions, { name: { default: 'x' } });
	// Assert
	eq(schema.ignored.sort(), ['area.lng', 'pages']);
	eq(completenessProblems({ ...schema, ignored: [] }, F.texts, F.widgets), []);
});

/* the texts without those of the sections an older format does not have */
function textsFor(kind, { sections }) {
	const known = sections.map(({ id }) => id);
	const gone = (ADDITIONS[kind].sections || []).filter(({ id }) => !known.includes(id));
	const isGone = (key) => gone.some(({ id }) => key.startsWith(`${kind}.section.${id}.`));
	return Object.fromEntries(Object.entries(texts).filter(([key]) => !isGone(key)));
}

test('versions: every frozen version resolves completely', async () => {
	for (const { id } of FROZEN) {
		const loaded = await load(id);
		eq(Object.keys(loaded.core).sort(), Object.keys(ADDITIONS).sort());
		for (const kind of Object.keys(ADDITIONS)) {
			const schema = loaded.schema(kind);
			eq(completenessProblems({ ...schema, ignored: [] }, textsFor(kind, schema), widgetsOf(kind)), []);
		}
	}
});

test('versions: the overrides name only keys of their version', async () => {
	for (const { id } of FROZEN) {
		const loaded = await load(id);
		const { overrides } = await import(`../../site/assets/schema/overrides/${id}.js`);
		for (const [kind, changes] of Object.entries(overrides)) {
			eq(resolve(kind, loaded.core[kind], {}, changes).ignored, []);
		}
	}
});

test('versions: checked against “none”, the hours of a source are an unknown field', async () => {
	// Arrange
	const { core } = await load('none');
	const source = { type: 'ical', url: 'https://example.test/', hours: 'Mo-Fr 10:00-18:00' };
	// Act and assert
	eq(CORE.fieldIssues('source', source), []);
	eq(
		CORE.fieldIssues('source', source, core).map((p) => p.path),
		['hours'],
	);
	eq(
		CORE.source(source, { schema: core }).map((p) => p.path),
		['hours'],
	);
	eq(
		CORE.file('sources/a.json', source, { schema: core }).map((p) => p.path),
		['hours'],
	);
});

/* ---------- parity, with the data scripts/test.sh takes from the core ---------- */

if (window.CORE_MIN_SCHEMA_VERSION !== undefined) {
	test('versions: the current version is the format the core asks for', () => {
		ok(
			CURRENT === window.CORE_MIN_SCHEMA_VERSION,
			`the core asks for the format “${window.CORE_MIN_SCHEMA_VERSION}”, the current schema is “${CURRENT}”: see “A new format version” in docs/schema.md`,
		);
	});
}
