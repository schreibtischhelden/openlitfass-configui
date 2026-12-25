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

/* withCommonFilters: what the core keeps, and why it drops the rest */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #114
function applyFilters(rows, cfg, ctx, warnings) {
	const today = localParts(ctx.now, ctx.tz)[0];
	let maxDate = '';
	if (cfg.daysAhead > 0) {
		const [y, mo, d] = today.split('-').map(Number);
		const w = normalizedWall({ year: y, month: mo, day: d + Number(cfg.daysAhead) });
		maxDate = `${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`;
	}
	const map = {};
	Object.keys(cfg.categoryMap || {}).forEach((k) => {
		map[categoryKey(k)] = cfg.categoryMap[k];
	});
	const f = cfg.categoryFilter || {};
	const deny = keySet(f.deny);
	const allow = keySet(f.allow);
	const include = keySet(f.include);
	const exclude = keySet(f.exclude);
	const attrs = {};
	Object.keys(cfg.categoryAttributes || {}).forEach((k) => {
		attrs[categoryKey(k)] = cfg.categoryAttributes[k] || {};
	});
	const allowed = Array.isArray(cfg.categories) && cfg.categories.length ? cfg.categories : null;
	const categoryRules = compileMatchRules(
		'categoryRules',
		(cfg.categoryRules || []).filter((r) => {
			if (trimSpace(String(r.category || ''))) return true;
			warnings.push(`categoryRules: rule “${r.regex}” on “${r.field}” has no category; the core skips it.`);
			return false;
		}),
		warnings,
	);
	const includeRules = compileMatchRules('include', cfg.include, warnings);
	const excludeRules = compileMatchRules('exclude', cfg.exclude, warnings);
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
	rows.forEach((row) => {
		const e = Object.assign({}, row.event, {
			location: Object.assign({}, row.event.location),
			price: Object.assign({}, row.event.price),
		});
		row.kept = e;
		row.dropped = '';
		if (row.outside) {
			row.dropped =
				'outside the iCalendar fetch window (today and the next ' +
				(cfg.daysAhead > 0 ? cfg.daysAhead : 180) +
				' days)';
			return;
		}
		// an event over several days stays as long as its last day is ahead
		if (e.date !== '' && (row.lastDay || e.date) < today) {
			row.dropped = 'in the past';
			return;
		}
		if (maxDate !== '' && e.date > maxDate) {
			row.dropped = `after daysAhead (${maxDate})`;
			return;
		}
		markCancelledByTitle(e);
		if (e.postponed) e.cancelled = true;
		e.image = keptImage(e.image, !!cfg.images);
		if (e.place === '') e.place = cfg.place || '';
		let names = e.categories?.length ? e.categories : [];
		if (!names.length && e.category !== '')
			names = cfg.categorySeparator ? e.category.split(cfg.categorySeparator) : [e.category];
		names = uniqueCategories(names);
		if (anyIn(deny, names) && !anyIn(allow, names)) {
			row.dropped = 'categoryFilter.deny';
			return;
		}
		names.forEach((n) => {
			if (attrs[categoryKey(n)] && attrs[categoryKey(n)].familyFriendly) e.familyFriendly = true;
		});
		let kept = [];
		let main = '';
		names.forEach((n) => {
			const k = categoryKey(n);
			if ((include && !include[k]) || exclude?.[k]) return;
			if (Object.hasOwn(map, k)) {
				n = map[k];
				if (main === '') main = n;
			}
			kept.push(n);
		});
		kept = uniqueCategories(kept);
		if (main === '' && kept.length) main = kept[0];
		e.category = main;
		e.categories = kept;
		for (const r of categoryRules) {
			if (matchString(r.rx, fieldValue(e, r.field))) {
				e.category = trimSpace(r.category);
				row.rule = `${r.field} ~ ${r.regex}`;
				break;
			}
		}
		if (allowed && allowed.indexOf(e.category) < 0) {
			row.dropped = `“categories” doesn’t list “${e.category}”`;
			return;
		}
		if (includeRules.length && !includeRules.some((r) => matchString(r.rx, fieldValue(e, r.field)))) {
			row.dropped = 'no include rule matches';
			return;
		}
		const ex = excludeRules.find((r) => matchString(r.rx, fieldValue(e, r.field)));
		if (ex) row.dropped = `exclude rule ${ex.field} ~ ${ex.regex}`;
	});
}

export { applyFilters };
