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

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function parseCompound(s) {
	const c = { tag: '', id: '', classes: [], attrs: [], nthOfType: 0 };
	if (s[0] === '*') {
		c.tag = '*';
		s = s.slice(1);
	} else if (s.length > 0 && isIdentChar(s[0])) {
		[c.tag, s] = readIdent(s);
		c.tag = c.tag.toLowerCase();
	}
	while (s.length > 0) {
		let name;
		switch (s[0]) {
			case '.':
				[name, s] = readIdent(s.slice(1));
				if (!name) throw new Error('empty class name');
				c.classes.push(name);
				break;
			case '#':
				[name, s] = readIdent(s.slice(1));
				if (!name) throw new Error('empty id');
				c.id = name;
				break;
			case '[': {
				const end = s.indexOf(']');
				if (end < 0) throw new Error("unclosed '['");
				const body = s.slice(1, end);
				s = s.slice(end + 1);
				const cond = { name: '', op: '', value: '' };
				for (const op of ['~=', '*=', '=']) {
					const at = body.indexOf(op);
					if (at >= 0) {
						cond.name = body.slice(0, at);
						cond.op = op;
						cond.value = body.slice(at + op.length);
						break;
					}
				}
				if (!cond.op) cond.name = body;
				cond.name = trimSpace(cond.name).toLowerCase();
				cond.value = trimSet(trimSpace(cond.value), '"\'');
				if (!cond.name) throw new Error('empty attribute name');
				c.attrs.push(cond);
				break;
			}
			case ':':
				[name, s] = readIdent(s.slice(1));
				if (name === 'first-of-type') {
					c.nthOfType = 1;
				} else if (name === 'nth-of-type') {
					if (s[0] !== '(') throw new Error(':nth-of-type needs (n)');
					const end = s.indexOf(')');
					if (end < 0) throw new Error('unclosed :nth-of-type(');
					const v = trimSpace(s.slice(1, end));
					if (!/^[+-]?\d+$/.test(v) || Number(v) < 1) throw new Error(':nth-of-type only supports a plain number');
					c.nthOfType = Number(v);
					s = s.slice(end + 1);
				} else {
					throw new Error(`pseudo-class :${name} not supported`);
				}
				break;
			case ' ':
			case '\t':
			case '\n':
			case '>':
				return [c, s];
			default:
				throw new Error(`unexpected ${JSON.stringify(s[0])}`);
		}
	}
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

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #114
function compoundMatch(c, n) {
	if (n.nodeType !== 1) return false;
	const tag = n.localName;
	if (c.tag && c.tag !== '*' && tag !== c.tag) return false;
	if (c.id && (attrOf(n, 'id') || '') !== c.id) return false;
	if (c.classes.length) {
		const have = fields(attrOf(n, 'class') || '');
		if (!c.classes.every((want) => have.indexOf(want) >= 0)) return false;
	}
	for (const a of c.attrs) {
		const v = attrOf(n, a.name);
		if (v === null) return false;
		if (a.op === '=' && v !== a.value) return false;
		if (a.op === '~=' && fields(v).indexOf(a.value) < 0) return false;
		if (a.op === '*=' && v.indexOf(a.value) < 0) return false;
	}
	if (c.nthOfType > 0) {
		let idx = 0;
		for (let s = n.parentNode.firstChild; s; s = s.nextSibling) {
			if (s.nodeType === 1 && s.localName === tag) idx++;
			if (s === n) break;
		}
		if (idx !== c.nthOfType) return false;
	}
	return true;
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
