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

export { table, testEventCells };
