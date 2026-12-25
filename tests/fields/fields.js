/* Field parity: every field of the core's config structs (window.CORE_FIELDS,
   written by walk_test.go) has an input in a form, or is listed below with
   the reason why it has none. The inputs are the field descriptors of
   kinds/forms.js (forms) whose label is in a :::form block of
   the page (window.CONFIG_PAGES). Kinds whose page is built from the schema
   (migrated) are left to tests/schema. */
import { forms } from '../../site/assets/kinds/forms.js';
import { ADDITIONS } from '../../site/assets/schema/versions.js';
import { eq, test } from '../sourcetest/harness.js';

/* field paths without an input, each with its reason; a path covers the
   fields below it */
const RULE_TARGETS = [
	'sourceId',
	'title',
	'description',
	'category',
	'organizer',
	'url',
	'image',
	'locationName',
	'locationAddress',
	'locationLat',
	'locationLng',
	'placeRef',
	'date',
	'startTime',
	'endTime',
	'dateRange',
	'hours',
];
const WITHOUT_INPUT = {
	source: Object.assign(
		{
			status: 'written by fetch',
		},
		...RULE_TARGETS.map((t) => ({
			[`mapping.${t}.format`]: 'the core parses only start, end and endDate with a format',
		})),
	),
	inbox: {
		id: 'ignored: the id comes from the file name',
		lastSeen: 'ignored by the core',
		source: 'set by the core',
		sources: 'set by the core',
		aliases: 'set by the core',
		placeId: 'set by the core',
		imported: 'set by the core',
	},
	instance: {
		schemaVersion: 'written by the instance form (new files) and the migrations, never typed in',
	},
	places: {
		'places.*.hoursRules': 'output of the site build',
		'places.*.hoursView': 'output of the site build',
		'places.*.hoursViews': 'output of the site build',
		holidayDates: 'output of the site build',
	},
};

/* the field names of a page's :::form blocks, as markdown-pages.js builds
   them from the labels */
function formNames(markdown) {
	const names = new Set();
	(markdown.replace(/\r/g, '').match(/^:::form$[\s\S]*?^:::$/gm) || []).forEach((block) => {
		block.split('\n').forEach((line) => {
			const match = /^([^=[:]+?)\*?\s*=/.exec(line);
			if (match) names.add(match[1].trim().toLowerCase().replace(/\s+/g, '_'));
		});
	});
	return names;
}

/* the field paths the forms of one kind of file offer */
function offered(groups) {
	const paths = new Set();
	const missing = [];
	groups.forEach((group) => {
		const names = formNames(window.CONFIG_PAGES[group.page]);
		group.descs.forEach((d) => {
			if (!names.has(d.name)) {
				missing.push(`${group.page}.md has no field “${d.name}”`);
				return;
			}
			let keys;
			if (d.type === 'meta') keys = d.fills || [];
			else if (d.type === 'flags') keys = Object.values(d.flags);
			else keys = [d.key || d.name];
			keys
				.filter((key) => (group.mapKeys || []).indexOf(key) < 0)
				.forEach((key) => {
					const renamed = group.rename && key in group.rename ? group.rename[key] : key;
					paths.add((group.prefix || '') + renamed.replace(/^origin\.[^.]+\./, 'origin.*.'));
				});
		});
	});
	return { paths: paths, missing: missing };
}

const covers = (list, path) => list.some((entry) => path === entry || path.indexOf(`${entry}.`) === 0);

/* the tests that need the data scripts/test.sh takes from the core */
function parityTests() {
	test('fields: every kind of file of the core has a form', () => {
		const old = Object.keys(window.CORE_FIELDS).filter((kind) => !ADDITIONS[kind]?.migrated);
		eq(Object.keys(forms).sort(), old.sort());
	});

	Object.keys(forms).forEach((kind) => {
		const core = window.CORE_FIELDS[kind] || [];
		const skipped = Object.keys(WITHOUT_INPUT[kind] || {});

		test(`fields: ${kind}: every form field is on its page`, () => {
			eq(offered(forms[kind]).missing, []);
		});

		test(`fields: ${kind}: every core field has an input or a reason for none`, () => {
			// Arrange
			const paths = offered(forms[kind]).paths;
			// Act
			const gaps = core.filter((path) => !paths.has(path) && !covers(skipped, path));
			// Assert
			eq(gaps, []);
		});

		test(`fields: ${kind}: the list of fields without input is current`, () => {
			// Arrange
			const paths = Array.from(offered(forms[kind]).paths);
			// Act
			const gone = skipped.filter((entry) => !core.some((path) => covers([entry], path)));
			const offeredAnyway = skipped.filter((entry) => paths.some((path) => covers([entry], path)));
			// Assert
			eq(gone, []);
			eq(offeredAnyway, []);
		});

		test(`fields: ${kind}: the forms offer no field the core does not have`, () => {
			eq(
				Array.from(offered(forms[kind]).paths).filter((path) => core.indexOf(path) < 0),
				[],
			);
		});
	});
}

if (window.CORE_FIELDS) parityTests();
