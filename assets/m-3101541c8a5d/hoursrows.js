/* openLitfass config: an opening_hours text as the rows of the hours editor,
   for the plain forms of it: rules of weekdays with times or "off". Dates,
   comments, "24/7" and additional rules after a "," have no row. Pure
   functions, no DOM. */
import { hoursProblem } from './openinghours.js';

/** The days a row can name, in the order they are written; "ph" stands for
 *  public holidays. */
const DAYS = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su', 'ph'];
const WEEK = DAYS.slice(0, 7);

/**
 * @typedef {{ days: string[], closed: boolean, spans: { from: string, until: string }[] }} Row
 */

const TIME = '(\\d{1,2}:\\d\\d)';
const SPAN = new RegExp(`^${TIME}-${TIME}$`);
const START = /^([01]?\d|2[0-3]):[0-5]\d$/;
const END = /^(([01]?\d|2[0-3]):[0-5]\d|24:00)$/;
const DAY_RANGE = /^([a-z]{2})(?:-([a-z]{2}))?$/;

/* the days of "Mo-Fr,PH", null if a part is none */
function daysOf(selector) {
	const days = new Set();
	for (const part of selector.split(',')) {
		const [, from, to] = DAY_RANGE.exec(part) || [];
		if (from === 'ph' && !to) {
			days.add('ph');
			continue;
		}
		let at = WEEK.indexOf(from);
		const end = WEEK.indexOf(to || from);
		if (at < 0 || end < 0) return null;
		days.add(WEEK[at]);
		while (at !== end) {
			at = (at + 1) % 7;
			days.add(WEEK[at]);
		}
	}
	return DAYS.filter((day) => days.has(day));
}

/** @returns {Row | null} */
function rowOf(rule) {
	const words = rule
		.toLowerCase()
		.replace(/[–—]/g, '-')
		.replace(/\s*([-,])\s*/g, '$1')
		.trim()
		.split(/\s+/);
	if (words.length > 2) return null;
	const [times, selector] = [...words].reverse();
	const days = selector === undefined ? [...WEEK] : daysOf(selector);
	if (!days) return null;
	if (times === 'off' || times === 'closed') return { days, closed: true, spans: [{ from: '', until: '' }] };
	const spans = times.split(',').map((span) => SPAN.exec(span));
	if (spans.some((span) => !span)) return null;
	return { days, closed: false, spans: spans.map(([, from, until]) => ({ from, until })) };
}

/**
 * The rows of a text, null if it cannot be shown as rows.
 *
 * @param {string} text
 * @returns {Row[] | null}
 */
function readRows(text) {
	if (!text.trim()) return [];
	if (hoursProblem(text)) return null;
	const rows = text
		.split(';')
		.filter((rule) => rule.trim())
		.map(rowOf);
	return rows.every(Boolean) ? rows : null;
}

const capital = (day) => (day === 'ph' ? 'PH' : `${day[0].toUpperCase()}${day[1]}`);

/* "Mo-We,Sa,Su,PH": three days in a row or more are written as a range */
function selectorOf(days) {
	const parts = [];
	let run = [];
	const close = () => {
		if (run.length > 2) parts.push(`${capital(run[0])}-${capital(run.at(-1))}`);
		else parts.push(...run.map(capital));
		run = [];
	};
	for (const day of WEEK) {
		if (days.includes(day)) run.push(day);
		else close();
	}
	close();
	return [...parts, ...(days.includes('ph') ? ['PH'] : [])].join(',');
}

/** Whether nothing has been entered in a row yet. */
const isUntouched = ({ days, closed, spans }) =>
	!days.length && !closed && spans.every(({ from, until }) => !from && !until);

/**
 * What a row still lacks: 'days', 'times' or '' if it can be written.
 *
 * @param {Row} row
 */
function rowProblem(row) {
	if (!row.days.length) return 'days';
	if (row.closed) return '';
	return row.spans.every(({ from, until }) => START.test(from) && END.test(until)) ? '' : 'times';
}

/**
 * The text of the rows that can be written.
 *
 * @param {Row[]} rows
 */
function writeRows(rows) {
	return rows
		.filter((row) => !rowProblem(row))
		.map(({ days, closed, spans }) => {
			const times = closed ? 'off' : spans.map(({ from, until }) => `${from}-${until}`).join(',');
			return `${selectorOf(days)} ${times}`;
		})
		.join('; ');
}

export { DAYS, isUntouched, readRows, rowProblem, writeRows };
