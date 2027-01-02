/* Go's time package: the names of days and months and the length of months. */

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
];
const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];

function isLeap(y) {
	return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}

function daysIn(month, year) {
	if (month === 2 && isLeap(year)) return 29;
	return DAYS_BEFORE[month] - DAYS_BEFORE[month - 1];
}

export { DAYS_BEFORE, daysIn, isLeap, LONG_DAYS, LONG_MONTHS, SHORT_DAYS, SHORT_MONTHS };
