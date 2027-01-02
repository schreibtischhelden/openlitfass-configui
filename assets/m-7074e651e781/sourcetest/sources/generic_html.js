/* sources/generic_html.go: the items of an HTML page. */
import { attrOf, nodeText, parseHTML, parseSelector, queryAll, selMatch } from '../htmlsel/htmlsel.js';
import { regexValue } from '../mapping/rules.js';
import { goRegexp } from '../regexp/regexp.js';
import { trimSpace } from '../strings.js';
import { resolveURL, SourceError } from './source.js';

function extractValue(item, r, base) {
	let nodes;
	if (!r.sel) nodes = [item];
	else if (r.rule.all) {
		nodes = queryAll(r.sel, item);
		const skipN = Number(r.rule.skip) || 0;
		if (skipN > 0) nodes = skipN >= nodes.length ? [] : nodes.slice(skipN);
	} else {
		const all = queryAll(r.sel, item);
		nodes = all.length ? [all[0]] : [];
	}
	const parts = [];
	nodes.forEach((n) => {
		let v;
		if (r.rule.attr) {
			v = trimSpace(attrOf(n, r.rule.attr) || '');
			if (v !== '' && base && (r.rule.attr === 'href' || r.rule.attr === 'src')) v = resolveURL(v, base);
		} else if (r.rule.html) {
			v = n.innerHTML;
		} else {
			v = nodeText(n);
		}
		if (trimSpace(v) !== '') parts.push(v);
	});
	let v = parts.join(r.rule.html ? '</p>' : '\n');
	if (r.re && v !== '') v = regexValue(r.re, v);
	return trimSpace(v);
}

/* a selector of the config, its error named after the field */
function selector(where, src) {
	try {
		return parseSelector(src);
	} catch (e) {
		throw new SourceError(`${where}: ${e.message}`);
	}
}

/* one entry of "extract": { name, rule, sel, re } */
function extractRule(name, raw, warnings) {
	const rule = typeof raw === 'string' ? { selector: raw } : raw || {};
	const r = { name: name, rule: rule, sel: null, re: null };
	if (rule.selector) r.sel = selector(`extract “${name}”`, rule.selector);
	if (!rule.regex) return r;
	const rx = goRegexp(rule.regex);
	if (!rx.error) r.re = rx;
	else if (rx.error.kind === 'go') throw new SourceError(`extract “${name}”: regex: ${rx.error.message}`);
	else warnings.push(`extract “${name}”: ${rx.error.message}; the value is shown without the regex.`);
	return r;
}

/* for each item, the text of the last section element before it */
function sectionTexts(doc, sectionSelector, items) {
	const sel = selector('sectionSelector', sectionSelector);
	const sections = new Array(items.length).fill('');
	const index = new Map(items.map((it, k) => [it, k]));
	let current = '';
	(function walk(/** @type {Node} */ n) {
		for (let c = n.firstChild; c; c = c.nextSibling) {
			if (selMatch(sel, c, doc)) current = nodeText(c);
			if (index.has(c)) sections[index.get(c)] = current;
			walk(c);
		}
	})(doc);
	return sections;
}

function noindexWarning(doc, cfg, warnings) {
	const meta = doc.querySelector('meta[name="robots" i]');
	if (!meta || !/noindex|none|noarchive/i.test(meta.getAttribute('content') || '') || cfg.ignoreNoindex) return;
	warnings.push(
		'The sample has <meta name="robots" content="' +
			meta.getAttribute('content') +
			'">: the core drops the events of this page unless “Ignore noindex” is set.',
	);
}

function htmlItems(body, cfg, result) {
	if (!cfg.itemSelector) throw new SourceError('html source: “itemSelector” is required.');
	const itemSel = selector('itemSelector', cfg.itemSelector);
	const extract = cfg.extract || {};
	const rules = Object.keys(extract)
		.sort()
		.map((name) => extractRule(name, extract[name], result.warnings));
	const doc = parseHTML(body);
	const items = queryAll(itemSel, doc);
	if (!items.length) throw new SourceError(`itemSelector “${cfg.itemSelector}” matched nothing in the sample.`);
	const sections = cfg.sectionSelector ? sectionTexts(doc, cfg.sectionSelector, items) : null;
	const base = cfg.url || '';
	result.columns = (sections ? ['section'] : []).concat(rules.map((r) => r.name));
	noindexWarning(doc, cfg, result.warnings);
	return items.map((it, k) => {
		const values = {};
		if (sections) values.section = sections[k];
		rules.forEach((r) => {
			values[r.name] = extractValue(it, r, base);
		});
		return values;
	});
}

export { htmlItems };
