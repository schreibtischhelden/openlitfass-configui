/* htmlsel/htmlsel.go: CSS selectors and the text of HTML nodes. */
import { equalFold, fields, trimSet, trimSpace } from '../strings.js';

function isIdentChar(c) {
	return c === '-' || c === '_' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
}

function readIdent(s) {
	let k = 0;
	while (k < s.length && isIdentChar(s[k])) k++;
	return [s.slice(0, k), s.slice(k)];
}

/* "[name]", "[name=value]", "[name~=value]" or "[name*=value]" without the brackets */
function attrCondition(body) {
	const cond = { name: body, op: '', value: '' };
	for (const op of ['~=', '*=', '=']) {
		const at = body.indexOf(op);
		if (at >= 0) {
			cond.name = body.slice(0, at);
			cond.op = op;
			cond.value = body.slice(at + op.length);
			break;
		}
	}
	cond.name = trimSpace(cond.name).toLowerCase();
	cond.value = trimSet(trimSpace(cond.value), '"\'');
	if (!cond.name) throw new Error('empty attribute name');
	return cond;
}

/* reads ":first-of-type" or ":nth-of-type(n)" after the ":" into c; returns the rest */
function pseudoClass(c, s) {
	const [name, rest] = readIdent(s);
	if (name === 'first-of-type') {
		c.nthOfType = 1;
		return rest;
	}
	if (name !== 'nth-of-type') throw new Error(`pseudo-class :${name} not supported`);
	if (rest[0] !== '(') throw new Error(':nth-of-type needs (n)');
	const end = rest.indexOf(')');
	if (end < 0) throw new Error('unclosed :nth-of-type(');
	const v = trimSpace(rest.slice(1, end));
	if (!/^[+-]?\d+$/.test(v) || Number(v) < 1) throw new Error(':nth-of-type only supports a plain number');
	c.nthOfType = Number(v);
	return rest.slice(end + 1);
}

/* reads one ".class", "#id", "[…]" or pseudo-class into c; returns the rest */
function simpleSelector(c, s) {
	switch (s[0]) {
		case '.': {
			const [name, rest] = readIdent(s.slice(1));
			if (!name) throw new Error('empty class name');
			c.classes.push(name);
			return rest;
		}
		case '#': {
			const [name, rest] = readIdent(s.slice(1));
			if (!name) throw new Error('empty id');
			c.id = name;
			return rest;
		}
		case '[': {
			const end = s.indexOf(']');
			if (end < 0) throw new Error("unclosed '['");
			c.attrs.push(attrCondition(s.slice(1, end)));
			return s.slice(end + 1);
		}
		case ':':
			return pseudoClass(c, s.slice(1));
		default:
			throw new Error(`unexpected ${JSON.stringify(s[0])}`);
	}
}

/* a compound selector at the start of s: [compound, rest] */
function parseCompound(s) {
	const c = { tag: '', id: '', classes: [], attrs: [], nthOfType: 0 };
	if (s[0] === '*') {
		c.tag = '*';
		s = s.slice(1);
	} else if (s.length > 0 && isIdentChar(s[0])) {
		[c.tag, s] = readIdent(s);
		c.tag = c.tag.toLowerCase();
	}
	// white space and ">" end the compound
	while (s.length > 0 && ' \t\n>'.indexOf(s[0]) < 0) s = simpleSelector(c, s);
	return [c, s];
}

/* htmlsel.Parse; throws Error with the core's message */
function parseSelector(src) {
	const steps = [];
	let s = trimSpace(src);
	if (s === '') throw new Error('empty selector');
	let child = false;
	while (s.length > 0) {
		s = trimSet(s, ' \t\n', true, false);
		if (s[0] === '>') {
			if (steps.length === 0 || child) throw new Error(`selector ${JSON.stringify(src)}: misplaced '>'`);
			child = true;
			s = s.slice(1);
			continue;
		}
		if (s === '') break;
		let c;
		try {
			[c, s] = parseCompound(s);
		} catch (e) {
			throw new Error(`selector ${JSON.stringify(src)}: ${e.message}`);
		}
		steps.push({ c: c, child: child });
		child = false;
	}
	if (child) throw new Error(`selector ${JSON.stringify(src)}: dangling '>'`);
	return { steps: steps, src: src };
}

function attrOf(n, name) {
	const list = n.attributes;
	for (let k = 0; k < list.length; k++) {
		if (equalFold(list[k].name, name)) return list[k].value;
	}
	return null;
}

function attrMatches(n, cond) {
	const v = attrOf(n, cond.name);
	if (v === null) return false;
	if (cond.op === '=') return v === cond.value;
	if (cond.op === '~=') return fields(v).indexOf(cond.value) >= 0;
	if (cond.op === '*=') return v.indexOf(cond.value) >= 0;
	return true;
}

function hasClasses(n, classes) {
	if (!classes.length) return true;
	const have = fields(attrOf(n, 'class') || '');
	return classes.every((want) => have.indexOf(want) >= 0);
}

/* the position of n among its siblings with the same tag, from 1 */
function indexOfType(n) {
	let idx = 0;
	for (let s = n.parentNode.firstChild; s; s = s.nextSibling) {
		if (s.nodeType === 1 && s.localName === n.localName) idx++;
		if (s === n) break;
	}
	return idx;
}

function compoundMatch(c, n) {
	if (n.nodeType !== 1) return false;
	if (c.tag && c.tag !== '*' && n.localName !== c.tag) return false;
	if (c.id && (attrOf(n, 'id') || '') !== c.id) return false;
	if (!hasClasses(n, c.classes)) return false;
	if (!c.attrs.every((cond) => attrMatches(n, cond))) return false;
	return !(c.nthOfType > 0) || indexOfType(n) === c.nthOfType;
}

function matchAt(sel, i, n, scope) {
	if (!compoundMatch(sel.steps[i].c, n)) return false;
	if (i === 0) return true;
	const limit = scope ? scope.parentNode : null;
	if (sel.steps[i].child) {
		const p = n.parentNode;
		return !!p && p !== limit && matchAt(sel, i - 1, p, scope);
	}
	for (let p = n.parentNode; p && p !== limit; p = p.parentNode) {
		if (matchAt(sel, i - 1, p, scope)) return true;
	}
	return false;
}

function selMatch(sel, n, scope) {
	return matchAt(sel, sel.steps.length - 1, n, scope);
}

function queryAll(sel, root) {
	const out = [];
	(function walk(n) {
		for (let c = n.firstChild; c; c = c.nextSibling) {
			if (selMatch(sel, c, root)) out.push(c);
			walk(c);
		}
	})(root);
	return out;
}

function nodeText(n) {
	let b = '';
	(function walk(x) {
		if (x.nodeType === 3) b += x.data;
		else if (x.nodeType === 1) {
			if (x.localName === 'script' || x.localName === 'style') return;
			if (x.localName === 'br') b += ' ';
		}
		for (let c = x.firstChild; c; c = c.nextSibling) walk(c);
		if (x.nodeType === 1 && (x.localName === 'p' || x.localName === 'div' || x.localName === 'li')) b += ' ';
	})(n);
	return fields(b).join(' ');
}

function parseHTML(body) {
	const doc = new DOMParser().parseFromString(body, 'text/html');
	// The core parses with scripting enabled: <noscript> holds raw text.
	Array.prototype.forEach.call(doc.querySelectorAll('noscript'), (el) => {
		el.textContent = el.innerHTML;
	});
	return doc;
}

export { attrOf, nodeText, parseHTML, parseSelector, queryAll, selMatch };
