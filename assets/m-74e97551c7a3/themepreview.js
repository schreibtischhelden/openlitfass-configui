/* openLitfass config: the preview of the page Theme, pieces of the core's
   interface drawn with the colour tokens set on the returned element. */
import { el } from './elements.js';

const span = (cls, children) => el('span', { class: cls }, [].concat(children || []));

/* card: { cls, time, badge: [kind, text] or null, category, title, place,
   star } */
function eventCard(card) {
	const badges = card.badge ? [span(`olp-badge olp-badge-${card.badge[0]}`, card.badge[1])] : [];
	return el('div', { class: `olp-card ${card.cls || ''}` }, [
		span('olp-time', card.time),
		el('div', { class: 'olp-body' }, [
			el('div', { class: 'olp-badges' }, badges.concat([span('olp-category', card.category)])),
			el('div', { class: 'olp-title', text: card.title }),
			el('div', { class: 'olp-meta', text: card.place }),
		]),
		span(`olp-star${card.star ? ' olp-star-on' : ''}`, card.star ? '★' : '☆'),
	]);
}

const CARDS = [
	{
		cls: 'olp-ended',
		time: '11:00',
		badge: ['ended', 'Ended'],
		category: 'Family',
		title: 'Puppet matinee',
		place: 'Library · free',
		star: true,
	},
	{ time: '19:30', category: 'Concert', title: 'An evening of chamber music', place: 'Town hall · €12', star: true },
	{
		cls: 'olp-running',
		time: '18:00',
		badge: ['success', 'Running'],
		category: 'Market',
		title: 'Night market',
		place: 'Old square · free',
	},
	{
		time: '20:00',
		badge: ['danger', 'Sold out'],
		category: 'Theatre',
		title: 'The open window',
		place: 'Small stage · €18',
	},
	{
		cls: 'olp-cancelled',
		time: '21:00',
		badge: ['danger', 'Cancelled'],
		category: 'Film',
		title: 'Open-air cinema',
		place: 'City park · €8',
	},
];

function header() {
	return el('div', { class: 'olp-header' }, [
		el('div', { class: 'olp-name' }, [span('', 'Calendar'), span('olp-hover', '☰')]),
		el('div', { class: 'olp-search' }, [span('', 'Search events'), span('olp-clear', '×')]),
	]);
}

/* the chips, the day, the cards and what is around them */
function page() {
	return el('div', { class: 'olp-page' }, [
		el('div', { class: 'olp-chips' }, [
			span('olp-chip olp-chip-on', '✓ Music'),
			span('olp-chip olp-chip-included', 'Concert'),
			span('olp-chip', 'Theatre'),
			span('olp-count', '2'),
		]),
		el('div', { class: 'olp-day', text: 'Saturday, 9 May' }),
		...CARDS.map(eventCard),
		el('div', { class: 'olp-notice', text: 'This event has been cancelled.' }),
		el('div', { class: 'olp-buttons' }, [
			span('olp-button olp-button-main', 'Save event'),
			span('olp-button olp-focus', 'Share'),
			span('olp-link', 'Event page'),
			span('olp-button olp-disabled', 'Previous'),
		]),
		el('div', { class: 'olp-extras' }, [
			span('olp-pin', ''),
			span('olp-popup', 'Shadow'),
			span('olp-backdrop', span('olp-popup olp-popup-strong', 'Dialog')),
		]),
	]);
}

/* A picture, not a working interface: one image for assistive technology,
   nothing in it takes the focus. The contrast table has its content.
   modeName: e.g. "light mode" */
function preview(modeName) {
	return el(
		'div',
		{
			class: 'cfg-theme-preview',
			role: 'img',
			'aria-label': `Preview of the calendar in ${modeName}; the contrast table lists its colours.`,
		},
		[header(), page()],
	);
}

export { preview, span };
