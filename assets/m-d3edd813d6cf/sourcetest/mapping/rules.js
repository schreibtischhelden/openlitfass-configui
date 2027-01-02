/* mapping/rules.go: what one field rule reads from an item. */
import { goRegexp, mustRegexp, replaceAll } from '../regexp/regexp.js';
import { goParseFloat } from '../strconv.js';
import { equalFold, trimSet, trimSpace } from '../strings.js';
import { parseLayout } from '../time/format.js';
import { addDate, toInstant, wallAt, wallToInstant } from '../time/zone.js';
import { getBool, getString } from './path.js';

let RULE_RE = null;

function ruleRegexps() {
	if (!RULE_RE) {
		RULE_RE = {
			placeholder: mustRegexp('\\{([^{}]+)\\}'),
			emptySep: mustRegexp('\\s*,(\\s*,)+'),
			multiSpace: mustRegexp('\\s{2,}'),
			germanMonth: mustRegexp(
				'(?i)\\b(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\\b\\.?',
			),
		};
	}
	return RULE_RE;
}

/* mapping.RegexValue */
function regexValue(rx, s) {
	const m = rx.re.exec(s);
	if (!m) return '';
	const idx = rx.names.value;
	if (idx > 0) return m[idx] === undefined ? '' : m[idx];
	if (m.length === 1) return m[0];
	const parts = [];
	for (let k = 1; k < m.length; k++) {
		const g = trimSpace(m[k] === undefined ? '' : m[k]);
		if (g !== '') parts.push(g);
	}
	return parts.join(' ');
}

/* mapping.inferYear */
function inferYear(parsed, tz, nowMs) {
	const w = parsed.zone ? wallAt(toInstant(parsed, tz), tz) : parsed.wall;
	const y = wallAt(nowMs, tz).year;
	let d = wallToInstant({ year: y, month: w.month, day: w.day, hour: w.hour, min: w.min, sec: w.sec, nsec: 0 }, tz);
	if (d < addDate(nowMs, tz, 0, -1, 0)) d = addDate(d, tz, 1, 0, 0);
	return d;
}

function resolveLayout(name) {
	switch (name) {
		case '':
		case 'RFC3339':
			return '2006-01-02T15:04:05Z07:00';
		case 'RFC1123Z':
			return 'Mon, 02 Jan 2006 15:04:05 -0700';
		case 'RFC1123':
			return 'Mon, 02 Jan 2006 15:04:05 MST';
		default:
			return name;
	}
}

function layoutHasClock(layout) {
	return (
		layout.indexOf('15') >= 0 || layout.indexOf('03') >= 0 || layout.indexOf('3:04') >= 0 || layout.indexOf(':04') >= 0
	);
}

const GERMAN_MONTHS = {
	januar: 'Jan',
	jänner: 'Jan',
	jan: 'Jan',
	februar: 'Feb',
	feb: 'Feb',
	märz: 'Mar',
	maerz: 'Mar',
	mär: 'Mar',
	mrz: 'Mar',
	april: 'Apr',
	apr: 'Apr',
	mai: 'May',
	juni: 'Jun',
	jun: 'Jun',
	juli: 'Jul',
	jul: 'Jul',
	august: 'Aug',
	aug: 'Aug',
	september: 'Sep',
	sept: 'Sep',
	sep: 'Sep',
	oktober: 'Oct',
	okt: 'Oct',
	november: 'Nov',
	nov: 'Nov',
	dezember: 'Dec',
	dez: 'Dec',
};

function germanMonthsToEnglish(s) {
	return replaceAll(ruleRegexps().germanMonth, s, (m) => {
		const key = m.replace(/\.$/, '').toLowerCase();
		return GERMAN_MONTHS[key] || m;
	});
}

function renderTemplate(item, tmpl) {
	const R = ruleRegexps();
	let s = replaceAll(R.placeholder, tmpl, (m) => {
		const alts = m.slice(1, -1).split('|');
		for (let k = 0; k < alts.length; k++) {
			const v = trimSpace(getString(item, trimSpace(alts[k])));
			if (v !== '') return v;
		}
		return '';
	});
	s = replaceAll(R.multiSpace, s, ' ');
	s = replaceAll(R.emptySep, s, ',');
	s = s.split(' ,').join(',');
	return trimSet(s, ' ,');
}

function regexNote(field, what, rx) {
	return rx.error.kind === 'go'
		? `${field}: the ${what} is invalid in Go, the core ignores it (${rx.error.message}).`
		: `${field}: ${rx.error.message}; the result may differ from the core.`;
}

function resolveString(item, rule, field, notes) {
	let s = '';
	if (rule.path) s = getString(item, rule.path);
	else if (rule.template) s = renderTemplate(item, rule.template);
	if (rule.regex && s !== '') {
		const rx = goRegexp(rule.regex);
		if (rx.error) notes.push(regexNote(field, 'regex', rx));
		else s = regexValue(rx, s);
	}
	if (s === '') s = rule.default || '';
	return s;
}

function resolveTime(item, rule, field, ctx, notes) {
	const s = trimSpace(resolveString(item, rule, field, notes));
	if (s === '') return null;
	const layouts = String(rule.format || '').split('|');
	for (let k = 0; k < layouts.length; k++) {
		const layout = resolveLayout(trimSpace(layouts[k]));
		const input = layout.indexOf('Jan') >= 0 ? germanMonthsToEnglish(s) : s;
		const parsed = parseLayout(layout, input);
		if (parsed.error) continue;
		let ms = toInstant(parsed, ctx.tz);
		if (layout.indexOf('2006') < 0 && layout.indexOf('06') < 0) ms = inferYear(parsed, ctx.tz, ctx.now);
		return { ms: ms, clock: layoutHasClock(layout) };
	}
	notes.push(
		field +
			': “' +
			s +
			'” matches none of the formats ' +
			layouts.map((l) => `“${resolveLayout(trimSpace(l))}”`).join(', ') +
			'.',
	);
	return null;
}

function resolveBool(item, r) {
	if (!r?.path) return false;
	if (r.equals) {
		const v = trimSpace(getString(item, r.path));
		return (
			v !== '' &&
			String(r.equals)
				.split('|')
				.some((want) => equalFold(v, trimSpace(want)))
		);
	}
	return getBool(item, r.path);
}

/* mapping.resolveCoords: a decimal pair within range and not 0,0, or
   null. Hex floats, which Go would also read, are not coordinates. */
function resolveCoords(latS, lngS) {
	const latT = trimSpace(latS);
	const lngT = trimSpace(lngS);
	if (/[xX]/.test(latT + lngT)) return null;
	const lat = goParseFloat(latT);
	const lng = goParseFloat(lngT);
	if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
	if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
	if (lat === 0 && lng === 0) return null;
	return [lat, lng];
}

export {
	GERMAN_MONTHS,
	germanMonthsToEnglish,
	inferYear,
	regexNote,
	regexValue,
	renderTemplate,
	resolveBool,
	resolveCoords,
	resolveString,
	resolveTime,
};
