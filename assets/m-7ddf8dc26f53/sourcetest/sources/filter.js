/* sources/filter.go: what the core keeps, and why it drops the rest. */
import { goRegexp, matchString, mustRegexp } from '../regexp/regexp.js';
import { trimSpace } from '../strings.js';
import { localParts, normalizedWall, pad } from '../time/zone.js';

const CANCEL_WORDS =
	'(?:abgesagt|entfällt|entfaellt|fällt aus|faellt aus|ausgefallen|verschoben|cancelled|canceled|postponed)';
let CANCEL_RE = null;

/* sources.markCancelledByTitle: the first marker that matches decides;
   "verschoben"/"postponed" also marks the event as postponed */
function markCancelledByTitle(e) {
	for (const rx of cancelRegexps()) {
		const m = rx.re.exec(e.title);
		if (m && m[0] !== '') {
			e.cancelled = true;
			if (/verschoben|postponed/i.test(m[0])) e.postponed = true;
			return;
		}
	}
}

function cancelRegexps() {
	if (!CANCEL_RE) {
		CANCEL_RE = [
			mustRegexp(
				'(?i)^\\s*(?:\\+{2,3}\\s*' +
					CANCEL_WORDS +
					'!?\\s*\\+{2,3}|[\\[(]\\s*' +
					CANCEL_WORDS +
					'!?\\s*[\\])]|' +
					CANCEL_WORDS +
					'\\s*[:!])',
			),
			mustRegexp(
				'(?i)(?:[\\[(]\\s*' +
					CANCEL_WORDS +
					'!?\\s*[\\])]|[-–—:]\\s*' +
					CANCEL_WORDS +
					'!?|\\+{2,3}\\s*' +
					CANCEL_WORDS +
					'!?\\s*\\+{2,3})\\s*$',
			),
			mustRegexp('^\\s*(?:ABGESAGT|ENTFÄLLT|FÄLLT AUS|VERSCHOBEN|CANCELLED|CANCELED|POSTPONED)\\s+[-–—]?\\s*\\S'),
		];
	}
	return CANCEL_RE;
}

function keptImage(raw, allowed) {
	if (!allowed || raw === '') return '';
	const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/?#]*)([\s\S]*)$/.exec(trimSpace(raw));
	if (m?.[1].toLowerCase() !== 'https' || !m[2] || m[2].indexOf('@') >= 0) return '';
	return `https://${m[2]}${m[3]}`;
}

const MATCH_FIELDS = ['title', 'location', 'organizer', 'category', 'description'];

function fieldValue(e, field) {
	switch (field) {
		case 'title':
			return e.title;
		case 'location':
			return `${e.location.name} ${e.location.address}`;
		case 'organizer':
			return e.organizer;
		case 'category':
			return e.category;
		case 'description':
			return e.description;
		default:
			return '';
	}
}

function compileMatchRules(kind, rules, warnings) {
	const out = [];
	(rules || []).forEach((r) => {
		if (MATCH_FIELDS.indexOf(r.field) < 0) {
			warnings.push(
				kind +
					': unknown field “' +
					r.field +
					'” (title, location, organizer, category, description); the core skips the rule.',
			);
			return;
		}
		const rx = goRegexp(String(r.regex || ''));
		if (rx.error) {
			warnings.push(
				kind +
					' “' +
					r.regex +
					'”: ' +
					(rx.error.kind === 'go'
						? `invalid in Go, the core skips the rule (${rx.error.message}).`
						: `${rx.error.message}; the rule is skipped here.`),
			);
			return;
		}
		out.push({ field: r.field, rx: rx, regex: r.regex, category: r.category });
	});
	return out;
}

function categoryKey(name) {
	return trimSpace(name).toLowerCase();
}

function keySet(names) {
	if (!names?.length) return null;
	const set = {};
	names.forEach((n) => {
		set[categoryKey(n)] = true;
	});
	return set;
}

function uniqueCategories(names) {
	const seen = {};
	const out = [];
	names.forEach((n) => {
		n = trimSpace(n);
		if (n === '' || seen[categoryKey(n)]) return;
		seen[categoryKey(n)] = true;
		out.push(n);
	});
	return out;
}

function anyIn(set, names) {
	if (!set) return false;
	if (!names.length) return !!set[''];
	return names.some((n) => set[categoryKey(n)]);
}

/* the last date daysAhead keeps, or '' */
function lastDate(today, daysAhead) {
	if (!(daysAhead > 0)) return '';
	const [y, mo, d] = today.split('-').map(Number);
	const w = normalizedWall({ year: y, month: mo, day: d + Number(daysAhead) });
	return `${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`;
}

/* an object by category key; value maps what is stored under it */
function byCategory(obj, value) {
	const out = {};
	Object.keys(obj || {}).forEach((k) => {
		out[categoryKey(k)] = value(obj[k]);
	});
	return out;
}

/* the filters of a source config, ready to apply */
function compileFilters(cfg, ctx, warnings) {
	const today = localParts(ctx.now, ctx.tz)[0];
	const f = cfg.categoryFilter || {};
	const categoryRules = (cfg.categoryRules || []).filter((r) => {
		if (trimSpace(String(r.category || ''))) return true;
		warnings.push(`categoryRules: rule “${r.regex}” on “${r.field}” has no category; the core skips it.`);
		return false;
	});
	return {
		cfg: cfg,
		today: today,
		maxDate: lastDate(today, cfg.daysAhead),
		map: byCategory(cfg.categoryMap, (v) => v),
		deny: keySet(f.deny),
		allow: keySet(f.allow),
		include: keySet(f.include),
		exclude: keySet(f.exclude),
		attrs: byCategory(cfg.categoryAttributes, (v) => v || {}),
		allowed: Array.isArray(cfg.categories) && cfg.categories.length ? cfg.categories : null,
		categoryRules: compileMatchRules('categoryRules', categoryRules, warnings),
		includeRules: compileMatchRules('include', cfg.include, warnings),
		excludeRules: compileMatchRules('exclude', cfg.exclude, warnings),
	};
}

/* why the date drops the row, or '' */
function droppedByDate(row, e, f) {
	if (row.outside) {
		const days = f.cfg.daysAhead > 0 ? f.cfg.daysAhead : 180;
		return `outside the iCalendar fetch window (today and the next ${days} days)`;
	}
	// an event over several days stays as long as its last day is ahead
	if (e.date !== '' && (row.lastDay || e.date) < f.today) return 'in the past';
	if (f.maxDate !== '' && e.date > f.maxDate) return `after daysAhead (${f.maxDate})`;
	return '';
}

/* cancellation, image and place, as the core sets them on every event */
function normalise(e, cfg) {
	markCancelledByTitle(e);
	if (e.postponed) e.cancelled = true;
	e.image = keptImage(e.image, !!cfg.images);
	if (e.place === '') e.place = cfg.place || '';
}

function categoryNames(e, separator) {
	let names = e.categories?.length ? e.categories : [];
	if (!names.length && e.category !== '') names = separator ? e.category.split(separator) : [e.category];
	return uniqueCategories(names);
}

/* categoryFilter.include and exclude, then categoryMap: the categories of
   the event, a mapped one first */
function mapCategories(e, names, f) {
	let kept = [];
	let main = '';
	names.forEach((n) => {
		const k = categoryKey(n);
		if ((f.include && !f.include[k]) || f.exclude?.[k]) return;
		if (Object.hasOwn(f.map, k)) {
			n = f.map[k];
			if (main === '') main = n;
		}
		kept.push(n);
	});
	kept = uniqueCategories(kept);
	if (main === '' && kept.length) main = kept[0];
	e.category = main;
	e.categories = kept;
}

const matches = (e) => (r) => matchString(r.rx, fieldValue(e, r.field));

/* sets the category by the first matching rule; why the rules on the
   result drop the event, or '' */
function applyRules(row, e, f) {
	const rule = f.categoryRules.find(matches(e));
	if (rule) {
		e.category = trimSpace(rule.category);
		row.rule = `${rule.field} ~ ${rule.regex}`;
	}
	if (f.allowed && f.allowed.indexOf(e.category) < 0) return `“categories” doesn’t list “${e.category}”`;
	if (f.includeRules.length && !f.includeRules.some(matches(e))) return 'no include rule matches';
	const ex = f.excludeRules.find(matches(e));
	return ex ? `exclude rule ${ex.field} ~ ${ex.regex}` : '';
}

/* why the core would drop the event e of a row, or ''; changes e as the
   core's filters do */
function filterRow(row, e, f) {
	const byDate = droppedByDate(row, e, f);
	if (byDate) return byDate;
	normalise(e, f.cfg);
	const names = categoryNames(e, f.cfg.categorySeparator);
	if (anyIn(f.deny, names) && !anyIn(f.allow, names)) return 'categoryFilter.deny';
	if (names.some((n) => f.attrs[categoryKey(n)]?.familyFriendly)) e.familyFriendly = true;
	mapCategories(e, names, f);
	return applyRules(row, e, f);
}

/* withCommonFilters: what the core keeps, and why it drops the rest */
function applyFilters(rows, cfg, ctx, warnings) {
	const filters = compileFilters(cfg, ctx, warnings);
	rows.forEach((row) => {
		const e = Object.assign({}, row.event, {
			location: Object.assign({}, row.event.location),
			price: Object.assign({}, row.event.price),
		});
		row.kept = e;
		row.dropped = filterRow(row, e, filters);
	});
}

export { applyFilters };
