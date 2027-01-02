/* Go's time zones: wall clocks and instants (with model.LocalParts). */

const dtfCache = new Map();

function dtf(tz) {
	if (!dtfCache.has(tz)) {
		dtfCache.set(
			tz,
			new Intl.DateTimeFormat('en-US', {
				timeZone: tz,
				hourCycle: 'h23',
				era: 'short',
				year: 'numeric',
				month: 'numeric',
				day: 'numeric',
				hour: 'numeric',
				minute: 'numeric',
				second: 'numeric',
			}),
		);
	}
	return dtfCache.get(tz);
}

function validTimeZone(tz) {
	try {
		dtf(tz);
		return true;
	} catch {
		return false;
	}
}

function utcMs(w) {
	const d = new Date(0);
	d.setUTCFullYear(w.year, w.month - 1, w.day);
	d.setUTCHours(w.hour || 0, w.min || 0, w.sec || 0, 0);
	return d.getTime();
}

/* the wall clock of instant ms in tz */
function wallAt(ms, tz) {
	const parts = {};
	dtf(tz)
		.formatToParts(new Date(Math.floor(ms / 1000) * 1000))
		.forEach((p) => {
			parts[p.type] = p.value;
		});
	let year = Number(parts.year);
	if (/^B/.test(parts.era)) year = 1 - year;
	return {
		year: year,
		month: Number(parts.month),
		day: Number(parts.day),
		hour: Number(parts.hour) % 24,
		min: Number(parts.minute),
		sec: Number(parts.second),
	};
}

function offsetAt(ms, tz) {
	const s = Math.floor(ms / 1000) * 1000;
	return utcMs(wallAt(s, tz)) - s;
}

/* time.Date(…, loc): Go's choice of offset, also in DST gaps and overlaps */
function wallToInstant(w, tz) {
	const unix = utcMs(w);
	let offset = offsetAt(unix, tz);
	if (offset !== 0) {
		const utc = unix - offset;
		const other = offsetAt(utc, tz);
		if (other !== offset) offset = other;
	}
	return unix - offset + (w.nsec || 0) / 1e6;
}

// zone abbreviations Go knows from the tz database of the instance zone
/** @type {[RegExp, Record<string, number>][]} */
const ZONE_NAMES = [
	[
		/^Europe\/(Berlin|Vienna|Zurich|Amsterdam|Brussels|Paris|Rome|Madrid|Prague|Warsaw|Copenhagen|Oslo|Stockholm|Luxembourg|Budapest|Bratislava|Ljubljana|Zagreb|Belgrade|Monaco|Malta|Andorra|Vaduz|San_Marino|Vatican|Gibraltar|Tirane|Sarajevo|Skopje|Podgorica|Busingen)$/,
		{ CET: 3600, CEST: 7200 },
	],
	[/^Europe\/London$/, { GMT: 0, BST: 3600 }],
	[/^Europe\/Dublin$/, { GMT: 0, IST: 3600 }],
	[/^(Europe\/Lisbon|Atlantic\/Canary|Atlantic\/Madeira)$/, { WET: 0, WEST: 3600 }],
	[
		/^Europe\/(Helsinki|Athens|Bucharest|Sofia|Riga|Tallinn|Vilnius|Kiev|Kyiv|Chisinau|Mariehamn)$/,
		{ EET: 7200, EEST: 10800 },
	],
	[/^(UTC|Etc\/UTC)$/, { UTC: 0 }],
];

function zoneNameOffset(name, tz) {
	for (const [re, names] of ZONE_NAMES) {
		if (re.test(tz) && name in names) return names[name];
	}
	return null;
}

/* the instant (ms since 1970) of a parsed value; values without a zone are
   wall clock times in tz */
function toInstant(parsed, tz) {
	const w = parsed.wall;
	const z = parsed.zone;
	const frac = (w.nsec || 0) / 1e6;
	if (!z) return wallToInstant(w, tz);
	if (z.utc) return utcMs(w) + frac;
	if ('offset' in z) return utcMs(w) - z.offset * 1000 + frac;
	// An abbreviation the zone doesn't know gets a made-up location, and
	// Go keeps the time as UTC: "10:00 GMT+2" and "10:00 EST" are 10:00 UTC.
	const offset = zoneNameOffset(z.name, tz);
	return utcMs(w) - (offset || 0) * 1000 + frac;
}

function pad(v, len) {
	return String(v).padStart(len, '0');
}

/* model.LocalParts */
function localParts(ms, tz) {
	const w = wallAt(ms, tz);
	return [`${pad(w.year, 4)}-${pad(w.month, 2)}-${pad(w.day, 2)}`, `${pad(w.hour, 2)}:${pad(w.min, 2)}`];
}

function addDate(ms, tz, years, months, days) {
	const w = wallAt(ms, tz);
	const frac = ms - Math.floor(ms / 1000) * 1000;
	return wallToInstant(
		{
			year: w.year + years,
			month: w.month + months,
			day: w.day + days,
			hour: w.hour,
			min: w.min,
			sec: w.sec,
			nsec: frac * 1e6,
		},
		tz,
	);
}

function normalizedWall(w) {
	const d = new Date(utcMs(w));
	return {
		year: d.getUTCFullYear(),
		month: d.getUTCMonth() + 1,
		day: d.getUTCDate(),
		hour: d.getUTCHours(),
		min: d.getUTCMinutes(),
		sec: d.getUTCSeconds(),
		nsec: w.nsec,
	};
}

export { addDate, localParts, normalizedWall, pad, toInstant, utcMs, validTimeZone, wallAt, wallToInstant };
