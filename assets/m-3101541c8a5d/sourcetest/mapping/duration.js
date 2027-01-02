/* sources/duration.go: the forms of a duration, in minutes. */
const MINUTES = /^(\d{1,4})\s*(?:m|min|min\.|mins|minutes?|minuten?)?$/i;
const CLOCK = /^(\d{1,2}):([0-5]\d)$/;
const ISO = /^PT(?:(\d{1,2})H)?(?:(\d{1,4})M)?(?:\d{1,6}S)?$/i;

const DAY = 24 * 60;

/* the minutes a text names, else 0; more than a day counts as none */
function parseDuration(text) {
	const plain = MINUTES.exec(text);
	const parts = CLOCK.exec(text) || ISO.exec(text);
	let minutes = 0;
	if (plain) minutes = Number(plain[1]);
	else if (parts) minutes = Number(parts[1] || 0) * 60 + Number(parts[2] || 0);
	return minutes <= DAY ? minutes : 0;
}

export { parseDuration };
