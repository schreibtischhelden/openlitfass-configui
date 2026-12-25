/* sources/ical_parse.go: an iCalendar file as events with their properties. */
import { equalFold, trimSet, trimSpace } from '../strings.js';

const ICAL_PROPERTIES = [
	'BEGIN',
	'END',
	'VERSION',
	'PRODID',
	'CALSCALE',
	'METHOD',
	'UID',
	'DTSTAMP',
	'DTSTART',
	'DTEND',
	'DURATION',
	'SUMMARY',
	'DESCRIPTION',
	'LOCATION',
	'URL',
	'ORGANIZER',
	'ATTENDEE',
	'CATEGORIES',
	'CLASS',
	'STATUS',
	'TRANSP',
	'SEQUENCE',
	'CREATED',
	'LAST-MODIFIED',
	'RRULE',
	'RDATE',
	'EXDATE',
	'RECURRENCE-ID',
	'GEO',
	'PRIORITY',
	'RESOURCES',
	'CONTACT',
	'COMMENT',
	'ATTACH',
	'RELATED-TO',
	'REQUEST-STATUS',
	'TZID',
	'TZNAME',
	'TZOFFSETFROM',
	'TZOFFSETTO',
	'TZURL',
	'TRIGGER',
	'ACTION',
	'REPEAT',
	'IMAGE',
	'COLOR',
	'CONFERENCE',
	'REFRESH-INTERVAL',
];

function startsICalProperty(l) {
	const m = /[;:]/.exec(l);
	if (!m || m.index <= 0) return false;
	const name = l.slice(0, m.index);
	if (name.startsWith('X-')) return /^[A-Z0-9-]*$/.test(name);
	return ICAL_PROPERTIES.indexOf(name) >= 0;
}

function unfoldStrict(s) {
	s = s.split('\r\n').join('\n').split('\r').join('\n');
	const lines = [];
	s.split('\n').forEach((l) => {
		if ((l[0] === ' ' || l[0] === '\t') && lines.length) lines[lines.length - 1] += l.slice(1);
		else lines.push(l);
	});
	return lines;
}

function unfold(s) {
	const crlf = s.split('\r\n').length - 1;
	if (crlf === 0 || crlf * 2 <= s.split('\n').length - 1) return unfoldStrict(s);
	const lines = [];
	let prevBare = false;
	s.split('\n').forEach((raw) => {
		const isCRLF = raw.endsWith('\r');
		const l = isCRLF ? raw.slice(0, -1) : raw;
		if (l === '') {
			// skipped
		} else if (!lines.length) {
			lines.push(l);
		} else if (prevBare && !startsICalProperty(l)) {
			if (l[0] === '\t') lines[lines.length - 1] += `\n${l.slice(1)}`;
			else lines[lines.length - 1] += ` ${l[0] === ' ' ? l.slice(1) : l}`;
		} else if (l[0] === ' ' || l[0] === '\t') {
			lines[lines.length - 1] += l.slice(1);
		} else {
			lines.push(l);
		}
		prevBare = !isCRLF;
	});
	return lines;
}

function parseICalLine(line) {
	let inQuote = false;
	let colon = -1;
	for (let k = 0; k < line.length; k++) {
		if (line[k] === '"') inQuote = !inQuote;
		else if (line[k] === ':' && !inQuote) {
			colon = k;
			break;
		}
	}
	if (colon < 0) return null;
	const parts = line.slice(0, colon).split(';');
	const p = { name: parts[0].toUpperCase(), params: {}, value: line.slice(colon + 1) };
	parts.slice(1).forEach((kv) => {
		const eq = kv.indexOf('=');
		if (eq >= 0) p.params[kv.slice(0, eq).toUpperCase()] = trimSet(kv.slice(eq + 1), '"');
	});
	return p;
}

function unescapeICal(s) {
	return s.replace(
		/\\[nN,;"\\]/g,
		(m) => ({ '\\n': '\n', '\\N': '\n', '\\,': ',', '\\;': ';', '\\"': '"', '\\\\': '\\' })[m],
	);
}

function parseCalendar(s) {
	const events = [];
	let calTZ = '';
	let cur = null;
	let depth = 0;
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	unfold(s).forEach((line) => {
		if (line === '') return;
		const p = parseICalLine(line);
		if (!p) return;
		if (p.name === 'BEGIN' && equalFold(p.value, 'VEVENT')) {
			cur = {};
			depth = 0;
		} else if (p.name === 'END' && equalFold(p.value, 'VEVENT')) {
			if (cur) events.push(cur);
			cur = null;
		} else if (cur && p.name === 'BEGIN') {
			depth++;
		} else if (cur && p.name === 'END') {
			depth--;
		} else if (cur && depth === 0) {
			cur[p.name] ||= [];
			cur[p.name].push(p);
		} else if (!cur && p.name === 'X-WR-TIMEZONE') {
			calTZ = trimSpace(p.value);
		}
	});
	return { events: events, calTZ: calTZ };
}

const first = (v, name) => v[name]?.[0] || null;
const vtext = (v, name) => {
	const p = first(v, name);
	return p ? unescapeICal(p.value) : '';
};

export { first, parseCalendar, unescapeICal, vtext };
