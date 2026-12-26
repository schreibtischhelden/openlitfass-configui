/* openLitfass config: sources/<name>.json: the steps, the repeated main
   request and the placeholders of their URLs, as the core checks them when
   it fetches. No DOM. */
import { RE } from '../../patterns.js';
import * as SOURCE_TEST from '../../sourcetest.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */

const BUILTIN_VARIABLES = ['today', 'until', 'months'];
const MONTH_PARTS = ['year', 'month', 'month2'];
const WHOLE_PLACEHOLDER = /^\{[A-Za-z0-9_]+\}$/;

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
/* what the file may hold instead is left to the check of the types */
const objectOf = (value) => (isObject(value) ? value : {});
const textOf = (value) => (typeof value === 'string' ? value : '');
/** @param {Record<string, any>} file */
const stepsOf = ({ steps }) => (Array.isArray(steps) ? steps : []).map(objectOf);

/**
 * The names of the variables the steps collect.
 *
 * @param {Record<string, any>} file
 */
export const variablesOf = (file) => [
	...new Set(stepsOf(file).flatMap(({ collect }) => Object.keys(objectOf(collect)))),
];

/** @param {string} url @param {string} label @returns {string} '' for an address or a collected link */
export function addressProblem(url, label) {
	if (!url || WHOLE_PLACEHOLDER.test(url) || RE.url.test(url)) return '';
	return `Enter “${label}” as a full address that starts with https:// (or http://).`;
}

function placeholderProblem(url, label, known) {
	const unknown = (url.match(/\{[A-Za-z0-9_]+\}/g) || []).filter((name) => !known.includes(name.slice(1, -1)));
	if (!unknown.length) return '';
	const isMonth = unknown.some((name) => MONTH_PARTS.includes(name.slice(1, -1)));
	const why = isMonth
		? '{year}, {month} and {month2} need “Repeat for” months without a query parameter'
		: 'no earlier step collects it';
	return `Remove ${unknown.join(', ')} from “${label}”: ${why}.`;
}

function goRegexProblem(source) {
	if (!source) return '';
	const { error } = SOURCE_TEST.internals.goRegexp(source);
	return error?.kind === 'go' ? error.message : '';
}

/** @returns {Problem[]} what the core rejects in a variable of a step */
function variableProblems(name, rule, type, path) {
	const p = [];
	if (name === 'months')
		p.push({ path, text: 'Choose another “Variable name”: “months” is built in.', blocks: true, ofName: true });
	const [key, label] = type === 'json' ? ['path', 'Variable path'] : ['selector', 'Variable selector'];
	if (!rule[key])
		p.push({
			path: `${path}.${key}`,
			text: `Enter “${label}”: ${type === 'json' ? 'a JSON' : 'an HTML'} step needs it.`,
			blocks: true,
		});
	const wrong = goRegexProblem(textOf(rule.regex));
	if (wrong) p.push({ path: `${path}.regex`, text: `Correct “Variable regex”: ${wrong}.`, blocks: true });
	return p;
}

/** @returns {Problem[]} */
function stepProblems({ type, url, collect }, path, known) {
	const address = addressProblem(textOf(url), 'Step URL');
	const placeholder = placeholderProblem(textOf(url), 'Step URL', known);
	return [
		...(address ? [{ path: `${path}.url`, text: address, blocks: true }] : []),
		...(placeholder ? [{ path: `${path}.url`, text: placeholder }] : []),
		...Object.entries(objectOf(collect)).flatMap(([name, rule]) =>
			variableProblems(name, objectOf(rule), type || 'html', `${path}.collect.${name}`),
		),
	];
}

/** @returns {Problem[]} */
function repeatProblems(repeat, url, known) {
	const { var: name, param } = repeat;
	const p = [];
	if (!name) p.push({ path: 'forEach.var', text: 'Enter “Repeat for”, or clear the fields below it.' });
	else if (!known.includes(name))
		p.push({ path: 'forEach.var', text: `Choose another “Repeat for”: no step collects “${name}”.` });
	const isMonths = name === 'months';
	if (!param && !url.includes('{item}') && !(isMonths && url.includes('{year}')))
		p.push({
			path: 'forEach.param',
			text: `Enter “Query parameter”, or put ${isMonths ? '{year} or {item}' : '{item}'} into “URL”.`,
		});
	return p;
}

/**
 * @param {Record<string, any>} file
 * @returns {Problem[]}
 */
export function requestProblems(file) {
	const steps = stepsOf(file);
	const url = textOf(file.url);
	const ofSteps = steps.flatMap((step, i) =>
		stepProblems(step, `steps[${i}]`, [...BUILTIN_VARIABLES, ...variablesOf({ steps: steps.slice(0, i) })]),
	);
	const known = [...BUILTIN_VARIABLES, ...variablesOf(file)];
	const repeat = isObject(file.forEach) ? file.forEach : null;
	const isInUrl = repeat && !repeat.param;
	const inUrl = [...(isInUrl ? ['item'] : []), ...(isInUrl && repeat.var === 'months' ? MONTH_PARTS : [])];
	const wrong = placeholderProblem(url, 'URL', [...known, ...inUrl]);
	return [
		...ofSteps,
		...(repeat ? repeatProblems(repeat, url, known) : []),
		...(wrong ? [{ path: 'url', text: wrong }] : []),
	];
}
