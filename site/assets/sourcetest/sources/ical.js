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

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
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
			if (!/^\d+$/.test(num)) return null;
			const v = Number(num);
			num = '';
			if (r === 'W') d += v * 7 * 86400000;
			else if (r === 'D') d += v * 86400000;
			else if (r === 'H' && inTime) d += v * 3600000;
			else if (r === 'M' && inTime) d += v * 60000;
			else if (r === 'S' && inTime) d += v * 1000;
			else return null;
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

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
function icalEvents(body, cfg, ctx, result) {
	if (body.indexOf('BEGIN:VCALENDAR') < 0)
		throw new SourceError('The sample is not an iCalendar file (no BEGIN:VCALENDAR).');
	const cal = parseCalendar(body);
	const vevents = cal.events;
	if (cfg.icalUTCAs) {
		const s = trimSpace(cfg.icalUTCAs);
		let shift = 0;
		if (!equalFold(s, 'local')) {
			const m = /^([+-])(\d{2}):?(\d{2})$/.exec(s);
			if (!m) throw new SourceError(`icalUTCAs “${cfg.icalUTCAs}”: want “local” or an offset like “+01:00”.`);
			shift = (Number(m[2]) * 60 + Number(m[3])) * 60000 * (m[1] === '-' ? -1 : 1);
		}
		vevents.forEach((v) => {
			['DTSTART', 'DTEND', 'RECURRENCE-ID', 'EXDATE'].forEach((name) => {
				(v[name] || []).forEach((p) => {
					p.value = p.value
						.split(',')
						.map((val) => {
							const parsed = parseLayout('20060102T150405Z', trimSpace(val));
							return parsed.error ? val : utcStamp(utcMs(parsed.wall) + shift);
						})
						.join(',');
				});
			});
		});
	}
	const overridden = {};
	vevents.forEach((v) => {
		const rid = first(v, 'RECURRENCE-ID');
		if (!rid) return;
		const t = parseICalTime(rid, cal.calTZ, ctx);
		if (t.error) return;
		const uid = vtext(v, 'UID');
		overridden[uid] ||= {};
		overridden[uid][Math.floor(t.ms / 1000)] = true;
	});
	const plainUIDs = {};
	vevents.forEach((v) => {
		if (!first(v, 'RECURRENCE-ID') && !first(v, 'RRULE'))
			plainUIDs[vtext(v, 'UID')] = (plainUIDs[vtext(v, 'UID')] || 0) + 1;
	});
	const rows = [];
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	vevents.forEach((v) => {
		const dtstart = first(v, 'DTSTART');
		if (!dtstart) return;
		const start = parseICalTime(dtstart, cal.calTZ, ctx);
		if (start.error) {
			result.warnings.push(`Skipped “${vtext(v, 'SUMMARY')}”: DTSTART: ${start.error}.`);
			return;
		}
		let length = 0;
		const dtend = first(v, 'DTEND');
		const dur = first(v, 'DURATION');
		if (dtend) {
			const end = parseICalTime(dtend, cal.calTZ, ctx);
			if (!end.error) length = end.ms - start.ms;
		} else if (dur) {
			const d = parseICalDuration(dur.value);
			if (d !== null) length = d;
		}
		const uid = vtext(v, 'UID');
		const rid = first(v, 'RECURRENCE-ID');
		const rule = first(v, 'RRULE');
		const recurring = !!rule && !rid;
		const notes = [];
		if (recurring)
			notes.push(
				'Repeats (RRULE:' +
					rule.value +
					'). The test mode shows only the first date; the core adds the others within the fetch window.',
			);
		const occ = start.ms;
		const outside = occ + length < ctx.from || occ >= ctx.to;
		if (outside && ctx.window) return;
		const ev = icalEvent(v, cfg, occ, length, start.allDay, ctx, start.wall);
		ev.cancelled = equalFold(trimSpace(vtext(v, 'STATUS')), 'CANCELLED');
		const geo = first(v, 'GEO');
		if (geo && ev.location.lat === undefined)
			notes.push(
				`GEO:${geo.value} is not a valid coordinate pair (“lat;lng” in degrees, not 0;0): the core ignores it.`,
			);
		if (recurring || (!rid && plainUIDs[uid] > 1)) ev.sourceId = `${uid}|${utcStamp(occ)}`;
		else if (rid) {
			const t = parseICalTime(rid, cal.calTZ, ctx);
			if (!t.error) ev.sourceId = `${uid}|${utcStamp(t.ms)}`;
		}
		const values = {};
		Object.keys(v).forEach((name) => {
			values[name] = v[name].map((p) => p.value).join(' | ');
		});
		const days = outside ? [ev] : splitDays(ev, occ, length, start.allDay, ctx);
		if (days[0] && days[0] !== ev)
			notes.push(
				'Runs over several days: the core shows only the opening days, with their hours (place or source); the test mode applies no opening hours.',
			);
		days.forEach((e) => rows.push({ item: values, event: e, notes: notes.slice(), outside: outside }));
	});
	return rows;
}

// biome-ignore lint/complexity/useMaxParams: split in #114
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function icalEvent(v, cfg, start, length, allDay, ctx, wall) {
	const ev = newEvent();
	ev.title = cleanText(vtext(v, 'SUMMARY'));
	ev.description = cleanMultiline(vtext(v, 'DESCRIPTION'));
	ev.url = trimSpace(vtext(v, 'URL'));
	ev.image = icalImage(v);
	ev.organizer = cfg.organizer || '';
	ev.familyFriendly = !!cfg.familyFriendly;
	ev.sourceId = vtext(v, 'UID');
	const cats = vtext(v, 'CATEGORIES');
	if (cats) ev.category = cleanText(cats.split(',')[0]);
	const org = first(v, 'ORGANIZER');
	if (org) {
		if (org.params.CN) ev.organizer = cleanText(org.params.CN);
		else {
			const name = cleanText(unescapeICal(org.value));
			if (name && !/^(mailto|https?|urn|tel|sip):/i.test(name)) ev.organizer = name;
		}
	}
	const apple = first(v, 'X-APPLE-STRUCTURED-LOCATION');
	if (apple?.params['X-TITLE']) {
		ev.location = {
			name: cleanText(unescapeICal(apple.params['X-TITLE'])),
			address: cleanText(unescapeICal(apple.params['X-ADDRESS'] || '')),
		};
	} else {
		ev.location = icalLocation(v) || { name: cfg.locationDefault || '', address: '' };
	}
	const geo = first(v, 'GEO');
	const coords = geo ? parseGeo(geo.value) : null;
	if (coords) [ev.location.lat, ev.location.lng] = coords;
	if (allDay) {
		ev.date = `${pad(wall.year, 4)}-${pad(wall.month, 2)}-${pad(wall.day, 2)}`;
		return ev;
	}
	[ev.date, ev.startTime] = localParts(start, ctx.tz);
	if (length > 0) {
		const [endDate, endTime] = localParts(start + length, ctx.tz);
		if (endDate === ev.date) ev.endTime = endTime;
	}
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

export { icalEvents, parseGeo };
