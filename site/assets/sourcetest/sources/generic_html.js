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

function htmlItems(body, cfg, result) {
	if (!cfg.itemSelector) throw new SourceError('html source: “itemSelector” is required.');
	let itemSel;
	try {
		itemSel = parseSelector(cfg.itemSelector);
	} catch (e) {
		throw new SourceError(`itemSelector: ${e.message}`);
	}
	const extract = cfg.extract || {};
	const rules = Object.keys(extract)
		.sort()
		.map((name) => {
			const raw = extract[name];
			const rule = typeof raw === 'string' ? { selector: raw } : raw || {};
			const r = { name: name, rule: rule, sel: null, re: null };
			if (rule.selector) {
				try {
					r.sel = parseSelector(rule.selector);
				} catch (e) {
					throw new SourceError(`extract “${name}”: ${e.message}`);
				}
			}
			if (rule.regex) {
				const rx = goRegexp(rule.regex);
				if (rx.error && rx.error.kind === 'go') throw new SourceError(`extract “${name}”: regex: ${rx.error.message}`);
				if (rx.error)
					result.warnings.push(`extract “${name}”: ${rx.error.message}; the value is shown without the regex.`);
				else r.re = rx;
			}
			return r;
		});
	const doc = parseHTML(body);
	const items = queryAll(itemSel, doc);
	if (!items.length) throw new SourceError(`itemSelector “${cfg.itemSelector}” matched nothing in the sample.`);
	let sections = null;
	if (cfg.sectionSelector) {
		let secSel;
		try {
			secSel = parseSelector(cfg.sectionSelector);
		} catch (e) {
			throw new SourceError(`sectionSelector: ${e.message}`);
		}
		sections = new Array(items.length).fill('');
		const index = new Map(items.map((it, k) => [it, k]));
		let current = '';
		(function walk(/** @type {Node} */ n) {
			for (let c = n.firstChild; c; c = c.nextSibling) {
				if (selMatch(secSel, c, doc)) current = nodeText(c);
				if (index.has(c)) sections[index.get(c)] = current;
				walk(c);
			}
		})(doc);
	}
	const base = cfg.url || '';
	result.columns = (sections ? ['section'] : []).concat(rules.map((r) => r.name));
	const meta = doc.querySelector('meta[name="robots" i]');
	if (meta && /noindex|none|noarchive/i.test(meta.getAttribute('content') || '') && !cfg.ignoreNoindex) {
		result.warnings.push(
			'The sample has <meta name="robots" content="' +
				meta.getAttribute('content') +
				'">: the core drops the events of this page unless “Ignore noindex” is set.',
		);
	}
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
