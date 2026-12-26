/* openLitfass config: the source page: the tables of the test mode. */
import { el } from '../../elements.js';
import * as SOURCE_TEST from '../../sourcetest.js';
import { short } from '../../strings.js';

function table(head, rows, cls) {
	return el('div', { class: `cfg-list${cls ? ` ${cls}` : ''}` }, [
		el('table', {}, [
			el('thead', {}, [
				el(
					'tr',
					{},
					head.map((h) => el('th', { scope: 'col', text: h })),
				),
			]),
			el(
				'tbody',
				{},
				rows.map((cells) =>
					el(
						'tr',
						{},
						cells.map((c) =>
							c instanceof Element
								? c.tagName === 'TD'
									? c
									: el('td', {}, [c])
								: el('td', { text: c == null ? '' : String(c) }),
						),
					),
				),
			),
		]),
	]);
}

/* like priceText in the core's web/js/price.js, without Intl's rounding */
function testPriceText(p) {
	const euro = (v) => `${String(v).replace('.', ',')} €`;
	if (p.free) return 'free';
	const parts = [];
	if (typeof p.advance === 'number') parts.push(`VVK ${euro(p.advance)}`);
	if (typeof p.door === 'number') parts.push(`AK ${euro(p.door)}`);
	if (parts.length) return parts.join(' · ');
	return typeof p.amount === 'number' ? euro(p.amount) : '';
}

function testEventCells(row, index) {
	const e = row.dropped ? row.event : row.kept;
	const time = e.startTime ? e.startTime + (e.endTime ? `–${e.endTime}` : '') : e.date ? 'all day' : '';
	const price = testPriceText(e.price);
	const flags = ['cancelled', 'postponed', 'soldOut', 'ticketRequired', 'registrationRequired', 'familyFriendly']
		.filter((k) => e[k])
		.join(', ');
	const status = row.dropped
		? el('td', { class: 'cfg-test-dropped', text: `dropped: ${row.dropped}` })
		: el('td', { class: 'cfg-test-kept', text: `kept${row.rule ? ` (category rule ${row.rule})` : ''}` });
	const details = el('details', {}, [
		el('summary', {
			text: row.notes.length ? row.notes.length + (row.notes.length === 1 ? ' note' : ' notes') : 'details',
		}),
		row.notes.length
			? el(
					'ul',
					{},
					row.notes.map((n) => el('li', { text: n })),
				)
			: document.createTextNode(''),
		el('p', { class: 'cfg-hint', text: 'Read from the item:' }),
		el('pre', {}, [el('code', { text: JSON.stringify(row.item, null, 2) })]),
		el('p', { class: 'cfg-hint', text: 'The event as the core writes it:' }),
		el('pre', {}, [
			el('code', { text: JSON.stringify(Object.assign(SOURCE_TEST.coreJSON(e), { sourceId: e.sourceId }), null, 2) }),
		]),
	]);
	if (row.notes.length) details.classList.add('cfg-test-notes');
	return [
		String(index + 1),
		status,
		e.date,
		time,
		short(e.title, 80),
		[e.category]
			.concat((e.categories || []).filter((c) => c !== e.category))
			.filter(Boolean)
			.join(', '),
		[e.location.name, e.location.address, e.location.lat !== undefined ? `${e.location.lat}, ${e.location.lng}` : '']
			.filter(Boolean)
			.join(', '),
		price,
		flags,
		details,
	];
}

const MAX_TEST_ROWS = 100;

/* how many events the sample gave and what became of them */
function testSummary(rows) {
	const dropped = rows.filter((r) => r.dropped).length;
	const noted = rows.filter((r) => r.notes.length).length;
	return (
		rows.length +
		(rows.length === 1 ? ' event' : ' events') +
		' from the sample: ' +
		(rows.length - dropped) +
		' kept, ' +
		dropped +
		' dropped by the filters' +
		(noted ? `; ${noted} with notes on the mapping` : '') +
		'.'
	);
}

/* what the values from the page read from each event container */
function valueTable(columns, shown) {
	return [
		el('h4', { text: 'Values per item' }),
		el('p', {
			class: 'cfg-hint',
			text: 'What the values from the page read from each event container; the field mapping refers to them by name.',
		}),
		table(
			['#'].concat(columns),
			shown.map((r, k) => [String(k + 1)].concat(columns.map((c) => short(r.item[c], 120)))),
		),
	];
}

/* the summary and the tables of a test run that did not stop */
function testTables(result) {
	const rows = result.rows;
	const nodes = [el('p', { class: 'cfg-test-summary', text: testSummary(rows) })];
	if (!rows.length) return nodes;
	const shown = rows.slice(0, MAX_TEST_ROWS);
	if (result.columns?.length) nodes.push(...valueTable(result.columns, shown));
	nodes.push(
		el('h4', { text: 'Events' }),
		table(
			['#', 'Status', 'Date', 'Time', 'Title', 'Category', 'Location', 'Price', 'Attributes', ''],
			shown.map(testEventCells),
			'cfg-test-events',
		),
	);
	if (rows.length > shown.length)
		nodes.push(el('p', { class: 'cfg-hint', text: `Showing the first ${shown.length} of ${rows.length} events.` }));
	return nodes;
}

export { testSummary, testTables };
