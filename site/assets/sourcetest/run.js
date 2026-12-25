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

/* Runs cfg (a source file's content) against sample. opts: tz (IANA
   zone, default Europe/Berlin), now (ms), presets ({ name: preset }),
   window ({ from, to } in ms: drop iCal dates outside, as the core does;
   default: keep them and say so).

   Returns { type, columns, rows: [{ item, event, notes, kept, dropped }],
   error, warnings }: item is what the mapping reads (the extracted values
   for html), event the mapped event, kept the event after the filters
   and dropped why the core would drop it ('' if kept). */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function run(cfg, sample, opts) {
	opts = opts || {};
	const result = { type: '', columns: null, rows: [], error: '', warnings: [] };
	let tz = opts.tz || DEFAULT_TZ;
	if (!validTimeZone(tz)) {
		result.warnings.push(`Unknown time zone “${tz}”; using ${DEFAULT_TZ}.`);
		tz = DEFAULT_TZ;
	}
	const now = opts.now === undefined ? Date.now() : opts.now;
	const ctx = { tz: tz, now: now };
	try {
		if (cfg.preset) {
			const preset = opts.presets?.[cfg.preset];
			if (!preset) throw new SourceError(`The preset “${cfg.preset}” is not known to this version of the config UI.`);
			cfg = expandPreset(cfg, preset);
		}
		const type = cfg.type || '';
		result.type = type;
		checkRegexes(cfg);
		if (cfg.authEnv) {
			result.warnings.push(
				'The core fetches this source with the credentials from ' +
					cfg.authEnv +
					'; the test mode never fetches and never uses credentials. Paste a sample you fetched yourself with the publisher’s login.',
			);
		}
		if (cfg.steps || cfg.forEach || /\{(today|until|[a-zA-Z]+)\}/.test(cfg.url || '')) {
			result.warnings.push(
				'The core first makes the requests of “steps”/“forEach”; paste the response of the main request, the one whose items become events.',
			);
		}
		if (type === 'html' || type === 'json' || type === 'rss') {
			const items =
				type === 'html' ? htmlItems(sample, cfg, result) : type === 'json' ? jsonItems(sample, cfg) : rssItems(sample);
			result.rows = items.map((item) => {
				const built = buildEvent(item, cfg.mapping, ctx);
				return { item: item, event: built.event, notes: built.notes, lastDay: built.lastDay };
			});
		} else if (type === 'ical') {
			if (opts.window) {
				ctx.from = opts.window.from;
				ctx.to = opts.window.to;
				ctx.window = true;
			} else {
				const today = wallAt(now, tz);
				ctx.from = wallToInstant({ year: today.year, month: today.month, day: today.day, hour: 0, min: 0, sec: 0 }, tz);
				ctx.to = wallToInstant(
					{
						year: today.year,
						month: today.month,
						day: today.day + (cfg.daysAhead > 0 ? Number(cfg.daysAhead) : 180) + 1,
						hour: 0,
						min: 0,
						sec: 0,
					},
					tz,
				);
			}
			result.rows = icalEvents(sample, cfg, ctx, result);
		} else if (type === 'wcs') {
			throw new SourceError(
				'The test mode doesn’t cover WCS sources: the core asks the WordPress plugin for the events of each week.',
			);
		} else if (type === 'openlitfass') {
			throw new SourceError(
				'The test mode doesn’t cover openLitfass sources: the core reads the other instance’s data/events.json as it is.',
			);
		} else {
			throw new SourceError(`Unknown source type “${type}”.`);
		}
		applyFilters(result.rows, cfg, ctx, result.warnings);
	} catch (e) {
		if (!(e instanceof SourceError)) throw e;
		result.error = e.message;
	}
	return result;
}

export { run };
