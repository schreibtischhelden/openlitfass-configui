/* sources/ical.go: the events of an iCalendar file, without RRULE expansion. */
import { newEvent } from '../model/event.js';
import { goParseFloat } from '../strconv.js';
import { equalFold, trimSet, trimSpace } from '../strings.js';
import { cleanMultiline, cleanText } from '../textclean/text.js';
import { parseLayout } from '../time/format.js';
import { localParts, normalizedWall, pad, utcMs, validTimeZone, wallAt, wallToInstant } from '../time/zone.js';
import { first, parseCalendar, unescapeICal, vtext } from './ical_parse.js';
import { SourceError } from './source.js';

/* sources.parseGeo: GEO "lat;lng" in degrees, or null when out of
   range, not numeric or 0;0. Unlike mapping.resolveCoords, the core
   reads hex floats here. */
function parseGeo(s) {
	const t = trimSpace(s);
	const semi = t.indexOf(';');
	if (semi < 0) return null;
	const lat = goParseFloat(trimSpace(t.slice(0, semi)));
	const lng = goParseFloat(trimSpace(t.slice(semi + 1)));
	if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
	if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
	if (lat === 0 && lng === 0) return null;
	return [lat, lng];
}

function parseICalTime(p, calTZ, ctx) {
	const v = trimSpace(p.value);
	if (equalFold(p.params.VALUE || '', 'DATE') || v.length === 8) {
		const parsed = parseLayout('20060102', v);
		if (parsed.error) return { error: parsed.error };
		return { ms: wallToInstant(parsed.wall, ctx.tz), allDay: true, wall: parsed.wall };
	}
	if (v.endsWith('Z')) {
		const parsed = parseLayout('20060102T150405Z', v);
		if (parsed.error) return { error: parsed.error };
		return { ms: utcMs(parsed.wall), allDay: false };
	}
	let tz = ctx.tz;
	const name = p.params.TZID || calTZ;
	if (name && validTimeZone(name.replace(/^\//, ''))) tz = name.replace(/^\//, '');
	const parsed = parseLayout('20060102T150405', v);
	if (parsed.error) return { error: parsed.error };
	return { ms: wallToInstant(parsed.wall, tz), allDay: false };
}

const HOUR = 3600000;
const DURATION_DATE = { W: 7 * 24 * HOUR, D: 24 * HOUR };
const DURATION_TIME = { H: HOUR, M: 60000, S: 1000 };

/* the milliseconds of one unit of a duration, or undefined */
function durationUnit(letter, inTime) {
	if (Object.hasOwn(DURATION_DATE, letter)) return DURATION_DATE[letter];
	return inTime && Object.hasOwn(DURATION_TIME, letter) ? DURATION_TIME[letter] : undefined;
}

function parseICalDuration(s) {
	s = trimSpace(s).toUpperCase();
	const neg = s.startsWith('-');
	s = s.replace(/^[+-]+/, '');
	if (!s.startsWith('P')) return null;
	let d = 0;
	let inTime = false;
	let num = '';
	for (const r of s.slice(1)) {
		if (r >= '0' && r <= '9') num += r;
		else if (r === 'T') inTime = true;
		else {
			const unit = durationUnit(r, inTime);
			if (!/^\d+$/.test(num) || unit === undefined) return null;
			d += Number(num) * unit;
			num = '';
		}
	}
	return neg ? -d : d;
}

function icalLocation(v) {
	const p = first(v, 'LOCATION');
	if (!p) return null;
	const raws = p.value.split('\n');
	if (raws.length === 1) {
		const name = cleanText(unescapeICal(p.value));
		return name ? { name: name, address: '' } : null;
	}
	const parts = raws.map((raw) => trimSpace(trimSet(cleanText(unescapeICal(raw)), '*•', true, false))).filter(Boolean);
	if (!parts.length) return null;
	return { name: parts[0], address: parts.slice(1).join(', ') };
}

function icalImage(v) {
	for (const p of v.IMAGE || []) {
		if (!equalFold(p.params.ENCODING || '', 'BASE64') && !equalFold(p.params.VALUE || '', 'BINARY'))
			return trimSpace(p.value);
	}
	for (const p of v.ATTACH || []) {
		if ((p.params.FMTTYPE || '').toLowerCase().startsWith('image/') && !equalFold(p.params.ENCODING || '', 'BASE64'))
			return trimSpace(p.value);
	}
	return '';
}

function utcStamp(ms) {
	const d = new Date(ms);
	return (
		pad(d.getUTCFullYear(), 4) +
		pad(d.getUTCMonth() + 1, 2) +
		pad(d.getUTCDate(), 2) +
		'T' +
		pad(d.getUTCHours(), 2) +
		pad(d.getUTCMinutes(), 2) +
		pad(d.getUTCSeconds(), 2)
	);
}

/* the texts of an event; cfg gives what the calendar leaves out */
function icalTexts(ev, v, cfg) {
	ev.title = cleanText(vtext(v, 'SUMMARY'));
	ev.description = cleanMultiline(vtext(v, 'DESCRIPTION'));
	ev.url = trimSpace(vtext(v, 'URL'));
	ev.image = icalImage(v);
	ev.organizer = cfg.organizer || '';
	ev.familyFriendly = !!cfg.familyFriendly;
	ev.sourceId = vtext(v, 'UID');
	const cats = vtext(v, 'CATEGORIES');
	if (cats) ev.category = cleanText(cats.split(',')[0]);
}

/* the name of ORGANIZER: its CN, else a value that is not an address */
function icalOrganizer(v) {
	const org = first(v, 'ORGANIZER');
	if (!org) return '';
	if (org.params.CN) return cleanText(org.params.CN);
	const name = cleanText(unescapeICal(org.value));
	return /^(mailto|https?|urn|tel|sip):/i.test(name) ? '' : name;
}

function icalPlace(v, cfg) {
	const apple = first(v, 'X-APPLE-STRUCTURED-LOCATION');
	let location;
	if (apple?.params['X-TITLE']) {
		location = {
			name: cleanText(unescapeICal(apple.params['X-TITLE'])),
			address: cleanText(unescapeICal(apple.params['X-ADDRESS'] || '')),
		};
	} else {
		location = icalLocation(v) || { name: cfg.locationDefault || '', address: '' };
	}
	const geo = first(v, 'GEO');
	const coords = geo ? parseGeo(geo.value) : null;
	if (coords) [location.lat, location.lng] = coords;
	return location;
}

/* date and times of an occurrence: { start, length, allDay, wall } */
function icalTime(ev, { start, length, allDay, wall }, ctx) {
	if (allDay) {
		ev.date = `${pad(wall.year, 4)}-${pad(wall.month, 2)}-${pad(wall.day, 2)}`;
		return;
	}
	[ev.date, ev.startTime] = localParts(start, ctx.tz);
	if (length > 0) {
		const [endDate, endTime] = localParts(start + length, ctx.tz);
		if (endDate === ev.date) ev.endTime = endTime;
	}
}

function icalEvent(v, cfg, occurrence, ctx) {
	const ev = newEvent();
	icalTexts(ev, v, cfg);
	ev.organizer = icalOrganizer(v) || ev.organizer;
	ev.location = icalPlace(v, cfg);
	icalTime(ev, occurrence, ctx);
	ev.cancelled = equalFold(trimSpace(vtext(v, 'STATUS')), 'CANCELLED');
	return ev;
}

function splitDays(ev, start, length, allDay, ctx) {
	let firstDay;
	let lastDay;
	if (allDay) {
		const n = Math.round(length / 86400000);
		if (n <= 1) return [ev];
		const w = wallAt(start, ctx.tz);
		firstDay = { year: w.year, month: w.month, day: w.day };
		lastDay = normalizedWall({ year: w.year, month: w.month, day: w.day + n - 1 });
	} else {
		if (length < 86400000) return [ev];
		firstDay = wallAt(start, ctx.tz);
		lastDay = wallAt(start + length - 1, ctx.tz);
	}
	const day = (w) => `${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`;
	const fromDay = localParts(ctx.from, ctx.tz)[0];
	const toDay = localParts(ctx.to, ctx.tz)[0];
	const last = day(lastDay);
	const out = [];
	for (let k = 0; ; k++) {
		const d = day(normalizedWall({ year: firstDay.year, month: firstDay.month, day: firstDay.day + k }));
		if (d > last || d >= toDay) break;
		if (d < fromDay) continue;
		const e = Object.assign({}, ev);
		if (d !== ev.date) {
			e.date = d;
			e.startTime = '';
			e.endTime = '';
		}
		e.sourceId = `${ev.sourceId}|${d}`;
		out.push(e);
		if (k > 400) break;
	}
	return out;
}

/* the milliseconds icalUTCAs adds to UTC times; 0 for "local" */
function utcShift(cfg) {
	const s = trimSpace(cfg.icalUTCAs);
	if (equalFold(s, 'local')) return 0;
	const m = /^([+-])(\d{2}):?(\d{2})$/.exec(s);
	if (!m) throw new SourceError(`icalUTCAs “${cfg.icalUTCAs}”: want “local” or an offset like “+01:00”.`);
	return (Number(m[2]) * 60 + Number(m[3])) * 60000 * (m[1] === '-' ? -1 : 1);
}

/* icalUTCAs: rewrites the UTC times of the calendar */
function shiftUTC(vevents, cfg) {
	const shift = utcShift(cfg);
	const moved = (val) => {
		const parsed = parseLayout('20060102T150405Z', trimSpace(val));
		return parsed.error ? val : utcStamp(utcMs(parsed.wall) + shift);
	};
	const names = ['DTSTART', 'DTEND', 'RECURRENCE-ID', 'EXDATE'];
	for (const p of vevents.flatMap((v) => names.flatMap((name) => v[name] || []))) {
		p.value = p.value.split(',').map(moved).join(',');
	}
}

/* how many events of a UID neither repeat nor replace a repetition */
function countPlain(vevents) {
	const count = {};
	for (const v of vevents) {
		if (!first(v, 'RECURRENCE-ID') && !first(v, 'RRULE')) count[vtext(v, 'UID')] = (count[vtext(v, 'UID')] || 0) + 1;
	}
	return count;
}

/* the length of an event in milliseconds, from DTEND or DURATION */
function eventLength(v, start, calTZ, ctx) {
	const dtend = first(v, 'DTEND');
	if (dtend) {
		const end = parseICalTime(dtend, calTZ, ctx);
		return end.error ? 0 : end.ms - start.ms;
	}
	const dur = first(v, 'DURATION');
	return (dur && parseICalDuration(dur.value)) || 0;
}

/* tells the occurrences of one UID apart, else leaves ev.sourceId */
function setSourceID(ev, v, start, { calTZ, plain, ctx }) {
	const uid = vtext(v, 'UID');
	const rid = first(v, 'RECURRENCE-ID');
	if (!rid && (first(v, 'RRULE') || plain[uid] > 1)) ev.sourceId = `${uid}|${utcStamp(start)}`;
	else if (rid) {
		const t = parseICalTime(rid, calTZ, ctx);
		if (!t.error) ev.sourceId = `${uid}|${utcStamp(t.ms)}`;
	}
}

/* what the test mode can't show of an event */
function icalNotes(v, ev) {
	const notes = [];
	const rule = first(v, 'RRULE');
	if (rule && !first(v, 'RECURRENCE-ID'))
		notes.push(
			'Repeats (RRULE:' +
				rule.value +
				'). The test mode shows only the first date; the core adds the others within the fetch window.',
		);
	const geo = first(v, 'GEO');
	if (geo && ev.location.lat === undefined)
		notes.push(`GEO:${geo.value} is not a valid coordinate pair (“lat;lng” in degrees, not 0;0): the core ignores it.`);
	return notes;
}

/* the rows of one VEVENT: none, one, or one for each day. calendar holds
   what all of them share: { cfg, calTZ, plain, ctx } */
function eventRows(v, calendar, warnings) {
	const { cfg, calTZ, ctx } = calendar;
	const dtstart = first(v, 'DTSTART');
	if (!dtstart) return [];
	const start = parseICalTime(dtstart, calTZ, ctx);
	if (start.error) {
		warnings.push(`Skipped “${vtext(v, 'SUMMARY')}”: DTSTART: ${start.error}.`);
		return [];
	}
	const length = eventLength(v, start, calTZ, ctx);
	const outside = start.ms + length < ctx.from || start.ms >= ctx.to;
	if (outside && ctx.window) return [];
	const ev = icalEvent(v, cfg, { start: start.ms, length, allDay: start.allDay, wall: start.wall }, ctx);
	const notes = icalNotes(v, ev);
	setSourceID(ev, v, start.ms, calendar);
	const values = {};
	Object.keys(v).forEach((name) => {
		values[name] = v[name].map((p) => p.value).join(' | ');
	});
	const days = outside ? [ev] : splitDays(ev, start.ms, length, start.allDay, ctx);
	if (days[0] && days[0] !== ev)
		notes.push(
			'Runs over several days: the core shows only the opening days, with their hours (place or source); the test mode applies no opening hours.',
		);
	return days.map((e) => ({ item: values, event: e, notes: notes.slice(), outside: outside }));
}

function icalEvents(body, cfg, ctx, result) {
	if (body.indexOf('BEGIN:VCALENDAR') < 0)
		throw new SourceError('The sample is not an iCalendar file (no BEGIN:VCALENDAR).');
	const cal = parseCalendar(body);
	if (cfg.icalUTCAs) shiftUTC(cal.events, cfg);
	const calendar = { cfg, calTZ: cal.calTZ, plain: countPlain(cal.events), ctx };
	return cal.events.flatMap((v) => eventRows(v, calendar, result.warnings));
}

export { icalEvents, parseGeo };
