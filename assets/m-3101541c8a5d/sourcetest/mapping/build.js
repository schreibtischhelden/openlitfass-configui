/* mapping/rules.go: BuildEvent and LastDay, an item mapped to an event. */
import { newEvent } from '../model/event.js';
import { trimSpace } from '../strings.js';
import { cleanMultiline, cleanText, safeURL } from '../textclean/text.js';
import { localParts } from '../time/zone.js';
import { parseDateRange, validDate } from './daterange.js';
import { parseDuration } from './duration.js';
import { resolvePrice } from './price.js';
import { resolveBool, resolveCoords, resolveString, resolveTime } from './rules.js';

const isValidDay = (day) => {
	const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
	return !!date && validDate({ month: Number(date[2]), day: Number(date[3]) }, Number(date[1]));
};

/* the last day a dateRange or an endDate names, else undefined */
function namedLastDay(item, m, ev, ctx) {
	const read = (field) => resolveString(item, m[field] || {}, field, []);
	const range = read('dateRange');
	if (range) {
		const r = parseDateRange(range, ctx);
		if (r && r.last > ev.date) return r.last;
	}
	const later = (last) => (last > ev.date ? last : '');
	if (m.endDate?.format) {
		const end = resolveTime(item, m.endDate, 'endDate', ctx, []);
		return end ? later(localParts(end.ms, ctx.tz)[0]) : undefined;
	}
	const s = read('endDate');
	const r = s ? parseDateRange(s, ctx) : null;
	return r ? later(r.first) : undefined;
}

/* the day the end time falls on, if it is after the start's */
function endTimeDay(item, m, ev, ctx) {
	const time = (field) => (m[field] ? resolveTime(item, m[field], field, ctx, []) : null);
	const start = time('start');
	const end = start && time('end');
	if (!end || end.ms <= start.ms) return '';
	let ms = end.ms;
	if (start.clock && end.clock) {
		if (ms - start.ms < 86400000) return '';
		ms -= 1; // an end at midnight belongs to the day before
	}
	const last = localParts(ms, ctx.tz)[0];
	return last > ev.date ? last : '';
}

/* mapping.Rules.LastDay: the last day of an event over several days, or ''.
   Notes on values that don't parse are left to buildEvent. */
function lastDay(item, m, ev, ctx) {
	if (!isValidDay(ev.date)) return '';
	return namedLastDay(item, m, ev, ctx) ?? endTimeDay(item, m, ev, ctx);
}

/* the texts and links; str reads one field of the mapping */
function mapTexts(ev, str) {
	ev.title = cleanText(str('title'));
	ev.description = cleanMultiline(str('description'));
	ev.category = cleanText(str('category'));
	ev.organizer = cleanText(str('organizer'));
	ev.url = safeURL(str('url'), true);
	ev.image = safeURL(str('image'), false);
}

function mapLocation(ev, m, str, notes) {
	ev.location = { name: cleanText(str('locationName')), address: cleanText(str('locationAddress')) };
	const coords = resolveCoords(str('locationLat'), str('locationLng'));
	if (coords) [ev.location.lat, ev.location.lng] = coords;
	else if (m.locationLat || m.locationLng)
		notes.push('No valid coordinates (locationLat, locationLng): the area filter needs the place’s coordinates.');
	ev.place = trimSpace(str('placeRef'));
}

function mapAttributes(ev, item, m) {
	for (const key of ['ticketRequired', 'registrationRequired', 'familyFriendly', 'postponed', 'soldOut']) {
		ev[key] = resolveBool(item, m[key]);
	}
	ev.cancelled = resolveBool(item, m.cancelled) || ev.postponed;
}

/* date and times: from the start and end rules, else as written */
function mapTime(ev, { item, m, ctx, str, notes }) {
	const start = m.start ? resolveTime(item, m.start, 'start', ctx, notes) : null;
	if (!start) {
		ev.date = str('date');
		ev.startTime = str('startTime');
		ev.endTime = str('endTime');
		return;
	}
	[ev.date, ev.startTime] = localParts(start.ms, ctx.tz);
	if (!start.clock) ev.startTime = '';
	if (start.clock && m.end) {
		const end = resolveTime(item, m.end, 'end', ctx, notes);
		if (end?.clock && end.ms > start.ms) ev.endTime = localParts(end.ms, ctx.tz)[1];
	}
}

function mapDuration(ev, str, notes) {
	const text = cleanText(str('duration'));
	if (!text) return;
	const minutes = parseDuration(text);
	if (minutes) ev.assumedDuration = minutes;
	else notes.push(`duration: “${text}” cannot be read and is ignored.`);
}

/* mapping.BuildEvent */
function buildEvent(item, m, ctx) {
	m = m || {};
	const notes = [];
	const str = (field) => resolveString(item, m[field] || {}, field, notes);
	const ev = newEvent();
	mapTexts(ev, str);
	mapLocation(ev, m, str, notes);
	ev.price = resolvePrice(item, m.price, notes);
	mapAttributes(ev, item, m);
	ev.sourceId = str('sourceId');
	mapTime(ev, { item, m, ctx, str, notes });
	mapDuration(ev, str, notes);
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
