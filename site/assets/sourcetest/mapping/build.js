/* mapping/rules.go: BuildEvent and LastDay, an item mapped to an event. */
import { newEvent } from '../model/event.js';
import { trimSpace } from '../strings.js';
import { cleanMultiline, cleanText, safeURL } from '../textclean/text.js';
import { localParts } from '../time/zone.js';
import { parseDateRange, validDate } from './daterange.js';
import { resolvePrice } from './price.js';
import { resolveBool, resolveCoords, resolveString, resolveTime } from './rules.js';

/* mapping.Rules.LastDay: the last day of an event over several days, or ''.
   Notes on values that don't parse are left to buildEvent. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function lastDay(item, m, ev, ctx) {
	const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ev.date);
	if (!date || !validDate({ month: Number(date[2]), day: Number(date[3]) }, Number(date[1]))) return '';
	const later = (last) => (last > ev.date ? last : '');
	const read = (field) => resolveString(item, m[field] || {}, field, []);
	const range = read('dateRange');
	if (range) {
		const r = parseDateRange(range, ctx);
		if (r && r.last > ev.date) return r.last;
	}
	const time = (field) => (m[field] ? resolveTime(item, m[field], field, ctx, []) : null);
	if (m.endDate?.format) {
		const end = time('endDate');
		if (end) return later(localParts(end.ms, ctx.tz)[0]);
	} else {
		const s = read('endDate');
		const r = s ? parseDateRange(s, ctx) : null;
		if (r) return later(r.first);
	}
	const start = time('start');
	const end = start && time('end');
	if (!end || end.ms <= start.ms) return '';
	let ms = end.ms;
	if (start.clock && end.clock) {
		if (ms - start.ms < 86400000) return '';
		ms -= 1; // an end at midnight belongs to the day before
	}
	return later(localParts(ms, ctx.tz)[0]);
}

/* mapping.BuildEvent */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function buildEvent(item, m, ctx) {
	m = m || {};
	const notes = [];
	const str = (field) => resolveString(item, m[field] || {}, field, notes);
	const ev = newEvent();
	ev.title = cleanText(str('title'));
	ev.description = cleanMultiline(str('description'));
	ev.category = cleanText(str('category'));
	ev.organizer = cleanText(str('organizer'));
	ev.url = safeURL(str('url'), true);
	ev.image = safeURL(str('image'), false);
	ev.location = { name: cleanText(str('locationName')), address: cleanText(str('locationAddress')) };
	const coords = resolveCoords(str('locationLat'), str('locationLng'));
	if (coords) [ev.location.lat, ev.location.lng] = coords;
	else if (m.locationLat || m.locationLng)
		notes.push('No valid coordinates (locationLat, locationLng): the area filter needs the place’s coordinates.');
	ev.place = trimSpace(str('placeRef'));
	ev.price = resolvePrice(item, m.price, notes);
	ev.ticketRequired = resolveBool(item, m.ticketRequired);
	ev.registrationRequired = resolveBool(item, m.registrationRequired);
	ev.familyFriendly = resolveBool(item, m.familyFriendly);
	ev.postponed = resolveBool(item, m.postponed);
	ev.soldOut = resolveBool(item, m.soldOut);
	ev.cancelled = resolveBool(item, m.cancelled) || ev.postponed;
	ev.sourceId = str('sourceId');
	const start = m.start ? resolveTime(item, m.start, 'start', ctx, notes) : null;
	if (start) {
		[ev.date, ev.startTime] = localParts(start.ms, ctx.tz);
		if (!start.clock) ev.startTime = '';
		if (start.clock && m.end) {
			const end = resolveTime(item, m.end, 'end', ctx, notes);
			if (end?.clock && end.ms > start.ms) ev.endTime = localParts(end.ms, ctx.tz)[1];
		}
	} else {
		ev.date = str('date');
		ev.startTime = str('startTime');
		ev.endTime = str('endTime');
	}
	const range = str('dateRange');
	if (range) {
		const r = parseDateRange(range, ctx);
		if (r) ev.date = r.first;
		else notes.push(`dateRange: “${range}” holds no date the core can read.`);
	}
	const last = lastDay(item, m, ev, ctx);
	if (last)
		notes.push(
			'Runs over several days, to ' +
				last +
				': the core makes one event per opening day from today on (hours of the event, its place or the source); the test mode shows only the first day.',
		);
	if (!ev.title) notes.push('No title.');
	if (!ev.date) notes.push('No date: the event can’t be shown.');
	return { event: ev, notes: notes, lastDay: last };
}

export { buildEvent };
