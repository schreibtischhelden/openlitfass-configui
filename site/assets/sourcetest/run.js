/* Runs a source config against a sample: what the core's sources package does. */
import { expandPreset } from './config/presets.js';
import { buildEvent } from './mapping/build.js';
import { goRegexp } from './regexp/regexp.js';
import { applyFilters } from './sources/filter.js';
import { htmlItems } from './sources/generic_html.js';
import { jsonItems } from './sources/generic_json.js';
import { rssItems } from './sources/generic_rss.js';
import { icalEvents } from './sources/ical.js';
import { SourceError } from './sources/source.js';
import { validTimeZone, wallAt, wallToInstant } from './time/zone.js';

const DEFAULT_TZ = 'Europe/Berlin';

/* The core compiles the regexes of the mapping, the price rule and the
   filter rules before it reads an item (core #227), and a regex that is
   invalid in Go fails the source, even if no item reaches it. */
function checkRegexes(cfg) {
	const bad = (where, src) => {
		if (!src) return;
		const rx = goRegexp(String(src));
		if (rx.error && rx.error.kind === 'go') throw new SourceError(`${where}: ${rx.error.message}`);
	};
	const m = cfg.mapping || {};
	Object.keys(m).forEach((field) => {
		const rule = m[field];
		if (!rule || typeof rule !== 'object') return;
		bad(`mapping ${field}: regex`, rule.regex);
		if (field === 'price') {
			['amountRegex', 'advanceRegex', 'doorRegex'].forEach((k) => bad(`mapping price: ${k}`, rule[k]));
		}
	});
	['include', 'exclude', 'categoryRules'].forEach((kind) => {
		(Array.isArray(cfg[kind]) ? cfg[kind] : []).forEach((r) => bad(`${kind} “${r?.regex}”`, r?.regex));
	});
}

/* the source config with its preset expanded */
function sourceConfig(cfg, presets) {
	if (!cfg.preset) return cfg;
	const preset = presets?.[cfg.preset];
	if (!preset) throw new SourceError(`The preset “${cfg.preset}” is not known to this version of the config UI.`);
	return expandPreset(cfg, preset);
}

/* what the test mode doesn't do when fetching */
function requestWarnings(cfg, warnings) {
	if (cfg.authEnv) {
		warnings.push(
			'The core fetches this source with the credentials from ' +
				cfg.authEnv +
				'; the test mode never fetches and never uses credentials. Paste a sample you fetched yourself with the publisher’s login.',
		);
	}
	if (cfg.steps || cfg.forEach || /\{(today|until|[a-zA-Z]+)\}/.test(cfg.url || '')) {
		warnings.push(
			'The core first makes the requests of “steps”/“forEach”; paste the response of the main request, the one whose items become events.',
		);
	}
}

/* a source without a daysAhead of its own takes that of the instance, as in
   the core (sources.All) */
function withInstanceDays(cfg, daysAhead) {
	if (cfg.daysAhead || !(Number.isInteger(daysAhead) && daysAhead > 0)) return cfg;
	return { ...cfg, daysAhead: daysAhead };
}

/* the rows of a source whose items the mapping reads */
function mappedRows(items, cfg, ctx) {
	return items.map((item) => {
		const built = buildEvent(item, cfg.mapping, ctx);
		return { item: item, event: built.event, notes: built.notes, lastDay: built.lastDay };
	});
}

/* the iCalendar fetch window: the given one, else today and daysAhead */
function setWindow(ctx, cfg, given) {
	if (given) {
		ctx.from = given.from;
		ctx.to = given.to;
		ctx.window = true;
		return;
	}
	const { year, month, day } = wallAt(ctx.now, ctx.tz);
	const midnight = (d) => wallToInstant({ year, month, day: d, hour: 0, min: 0, sec: 0 }, ctx.tz);
	ctx.from = midnight(day);
	ctx.to = midnight(day + (cfg.daysAhead > 0 ? Number(cfg.daysAhead) : 180) + 1);
}

/* by source type: the rows of the sample, before the filters */
const SOURCES = {
	html: ({ sample, cfg, ctx, result }) => mappedRows(htmlItems(sample, cfg, result), cfg, ctx),
	json: ({ sample, cfg, ctx }) => mappedRows(jsonItems(sample, cfg), cfg, ctx),
	rss: ({ sample, cfg, ctx }) => mappedRows(rssItems(sample), cfg, ctx),
	ical: ({ sample, cfg, ctx, result, window }) => {
		setWindow(ctx, cfg, window);
		return icalEvents(sample, cfg, ctx, result);
	},
	wcs: () => {
		throw new SourceError(
			'The test mode doesn’t cover WCS sources: the core asks the WordPress plugin for the events of each week.',
		);
	},
	openlitfass: () => {
		throw new SourceError(
			'The test mode doesn’t cover openLitfass sources: the core reads the other instance’s data/events.json as it is.',
		);
	},
};

/* the time zone to use, with a warning for an unknown one */
function timeZone(tz, warnings) {
	if (!tz) return DEFAULT_TZ;
	if (validTimeZone(tz)) return tz;
	warnings.push(`Unknown time zone “${tz}”; using ${DEFAULT_TZ}.`);
	return DEFAULT_TZ;
}

/* Runs cfg (a source file's content) against sample. opts: tz (IANA
   zone, default Europe/Berlin), now (ms), presets ({ name: preset }),
   window ({ from, to } in ms: drop iCal dates outside, as the core does;
   default: keep them and say so), daysAhead (that of instance.json, for a
   source without one).

   Returns { type, columns, rows: [{ item, event, notes, kept, dropped }],
   error, warnings }: item is what the mapping reads (the extracted values
   for html), event the mapped event, kept the event after the filters
   and dropped why the core would drop it ('' if kept). */
function run(cfg, sample, opts) {
	opts = opts || {};
	const result = { type: '', columns: null, rows: [], error: '', warnings: [] };
	const tz = timeZone(opts.tz, result.warnings);
	const ctx = { tz: tz, now: opts.now === undefined ? Date.now() : opts.now };
	try {
		cfg = withInstanceDays(sourceConfig(cfg, opts.presets), opts.daysAhead);
		result.type = cfg.type || '';
		checkRegexes(cfg);
		requestWarnings(cfg, result.warnings);
		if (!Object.hasOwn(SOURCES, result.type)) throw new SourceError(`Unknown source type “${result.type}”.`);
		result.rows = SOURCES[result.type]({ sample, cfg, ctx, result, window: opts.window });
		applyFilters(result.rows, cfg, ctx, result.warnings);
	} catch (e) {
		if (!(e instanceof SourceError)) throw e;
		result.error = e.message;
	}
	return result;
}

export { run };
