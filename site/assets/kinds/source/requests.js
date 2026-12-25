/* openLitfass config: sources/<name>.json: the steps, the repeated main
   request and the placeholders of their URLs, as the core checks them.
   No DOM. */
import { ordered } from '../../objects.js';
import { RE } from '../../patterns.js';
import * as SOURCE_TEST from '../../sourcetest.js';
import { COLLECT_ORDER } from './requestfields.js';

const BUILTIN_VARIABLES = ['today', 'until', 'months'];
const WHOLE_PLACEHOLDER = /^\{[A-Za-z0-9_]+\}$/;

const collectRules = (collect) =>
	Object.keys(collect || {}).map((name) => Object.assign({ name: name }, collect[name]));

function collectMap(rules) {
	const out = {};
	rules.forEach((r) => {
		const rule = ordered(Object.assign({}, r), COLLECT_ORDER);
		delete rule.name;
		out[r.name] = rule;
	});
	return out;
}

function unknownPlaceholders(url, known) {
	return (String(url).match(/\{[A-Za-z0-9_]+\}/g) || []).filter((m) => known.indexOf(m.slice(1, -1)) < 0);
}

function placeholderProblem(what, url, known) {
	const unknown = unknownPlaceholders(url, known);
	if (!unknown.length) return '';
	const month = unknown.some((m) => m === '{year}' || m === '{month}' || m === '{month2}');
	return (
		what +
		': unknown placeholder ' +
		unknown.join(', ') +
		(month ? ' ({year}, {month} and {month2} need “Repeat for” months without a query parameter).' : '.')
	);
}

function goRegexProblem(src) {
	const test = SOURCE_TEST;
	if (!src || !test) return '';
	const result = test.internals.goRegexp(src);
	return result.error && result.error.kind === 'go' ? result.error.message : '';
}

/* what the core rejects in one step on its own */
function stepProblems(step) {
	const p = [];
	const type = step.type || 'html';
	if (type !== 'html' && type !== 'json') p.push(`unknown step type “${type}”.`);
	if (!step.url) p.push('the URL is required.');
	else if (!WHOLE_PLACEHOLDER.test(step.url) && !RE.url.test(step.url))
		p.push('the URL must start with https:// (or http://).');
	const names = Object.keys(step.collect || {});
	if (!names.length) p.push('it needs at least one variable.');
	names.forEach((name) => {
		const rule = step.collect[name] || {};
		if (name === 'months') p.push('“months” is built in; choose another variable name.');
		if (type === 'html' && !rule.selector) p.push(`variable “${name}”: the selector is required.`);
		if (type === 'json' && !rule.path) p.push(`variable “${name}”: the path is required.`);
		const regex = goRegexProblem(rule.regex);
		if (regex) p.push(`variable “${name}”: invalid regex (${regex}).`);
	});
	return p;
}

/* the repeated main request; `inUrl` collects the placeholders its URL
   may use */
function forEachProblems(each, url, known, inUrl) {
	const p = [];
	if (!each.var) p.push('Repeat the main request: give the variable in “Repeat for”.');
	else if (known.indexOf(each.var) < 0) p.push(`Repeat the main request: no step collects “${each.var}”.`);
	if (each.param) return p;
	const months = each.var === 'months';
	if (url.indexOf('{item}') < 0 && !(months && url.indexOf('{year}') >= 0)) {
		p.push(
			'Repeat the main request: without a query parameter the URL needs ' + (months ? '{year} or {item}.' : '{item}.'),
		);
	}
	inUrl.push('item');
	if (months) inUrl.push('year', 'month', 'month2');
	return p;
}

/* steps, forEach and the placeholders of the URLs, as the core checks them
   when it fetches */
function requestProblems(obj) {
	const p = [];
	const known = BUILTIN_VARIABLES.slice();
	(Array.isArray(obj.steps) ? obj.steps : []).forEach((step, i) => {
		const what = `Step ${i + 1}`;
		stepProblems(step).forEach((problem) => p.push(`${what}: ${problem}`));
		const unknown = placeholderProblem(`${what} URL`, step.url || '', known);
		if (unknown) p.push(unknown);
		Object.keys(step.collect || {}).forEach((name) => {
			if (known.indexOf(name) < 0) known.push(name);
		});
	});
	const url = obj.url || '';
	const inUrl = known.slice();
	if (obj.forEach) p.push(...forEachProblems(obj.forEach, url, known, inUrl));
	const unknown = placeholderProblem('URL', url, inUrl);
	if (unknown) p.push(unknown);
	return p;
}
const requests = {
	problems: requestProblems,
	stepProblems: stepProblems,
	collectRules: collectRules,
	collectMap: collectMap,
};

export { collectMap, collectRules, requestProblems, requests, stepProblems, WHOLE_PLACEHOLDER };
