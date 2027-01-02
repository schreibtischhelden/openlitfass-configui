/* openLitfass config: dates and day patterns as the core reads them
   (internal/days). Pure functions, no DOM. */

function dateOK(year, month, day) {
	if (month < 1 || month > 12 || day < 1) return false;
	const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
	return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/* YYYY-MM-DD, as Go's time.Parse reads it */
function validDate(text) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	return !!m && dateOK(+m[1], +m[2], +m[3]);
}

/* one day pattern: YYYY-MM-DD, MM-DD, *-DD or easter±N; null if it is none
   of them */
function parseDay(text) {
	const s = String(text).trim();
	const easter = /^easter(?:([+-]\d+))?$/.exec(s);
	if (easter) return { kind: 'easter', offset: easter[1] ? parseInt(easter[1], 10) : 0 };
	if (s.indexOf('easter') === 0) return null;
	let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
	if (m && dateOK(+m[1], +m[2], +m[3])) return { kind: 'once', year: +m[1], month: +m[2], day: +m[3] };
	m = /^\*-(\d{2})$/.exec(s);
	if (m && +m[1] >= 1 && +m[1] <= 31) return { kind: 'monthly', day: +m[1] };
	// 2000 is a leap year, so 02-29 is accepted
	m = /^(\d{2})-(\d{2})$/.exec(s);
	if (m && dateOK(2000, +m[1], +m[2])) return { kind: 'yearly', month: +m[1], day: +m[2] };
	return null;
}

export { parseDay, validDate };
