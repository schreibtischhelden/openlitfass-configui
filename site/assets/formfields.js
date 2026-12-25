/* openLitfass config: the inputs of a page by their name, and what the forms
   of the :::form blocks need besides (theme, Docker Compose, legal pages).
   markdown-pages.js renders those: field names are the labels in lower case,
   spaces as "_". */
import { el } from './elements.js';

function fields(root, name) {
	return Array.prototype.slice.call(root.querySelectorAll(`[name="${CSS.escape(name)}"]`));
}

function field(root, name) {
	return fields(root, name)[0] || null;
}

function getValue(root, name) {
	const list = fields(root, name);
	if (!list.length) return undefined;
	if (list[0].type === 'checkbox') return list.filter((c) => c.checked).map((c) => c.value);
	if (list[0].type === 'radio') {
		const checked = list.find((r) => r.checked);
		return checked ? checked.value : '';
	}
	return list[0].value.trim();
}

function setValue(root, name, value) {
	const list = fields(root, name);
	if (!list.length) return;
	if (list[0].type === 'checkbox') {
		const values = Array.isArray(value) ? value : [];
		list.forEach((c) => {
			c.checked = values.indexOf(c.value) >= 0;
		});
	} else if (list[0].type === 'radio') {
		list.forEach((r) => {
			r.checked = r.value === value;
		});
	} else {
		list[0].value = value == null ? '' : String(value);
	}
}

/* hints, placeholders, extra attributes and datalists for the inputs of a
   :::form block */
function decorate(root, descs) {
	descs.forEach((d) => {
		const list = fields(root, d.name);
		if (!list.length) return;
		const first = list[0];
		if (d.placeholder && first.type !== 'checkbox' && first.type !== 'radio')
			first.setAttribute('placeholder', d.placeholder);
		Object.keys(d.attrs || {}).forEach((key) => first.setAttribute(key, d.attrs[key]));
		if (d.datalist) first.setAttribute('list', d.datalist);
		if (d.hint) {
			const anchor = first.closest('fieldset') || first;
			const hint = el('small', { class: 'cfg-hint', id: `${first.id || d.name}-hint`, text: d.hint });
			anchor.insertAdjacentElement('afterend', hint);
			first.setAttribute('aria-describedby', hint.id);
		}
	});
}

function datalist(id, values) {
	let list = document.getElementById(id);
	if (!list) {
		list = el('datalist', { id: id });
		document.body.appendChild(list);
	}
	list.textContent = '';
	values.forEach((value) => list.appendChild(el('option', { value: value })));
}

/* fills `target` from `source` while the user has not typed into it */
function autoFill(root, sourceName, targetName, make) {
	const source = field(root, sourceName);
	const target = field(root, targetName);
	if (!source || !target) return;
	target.dataset.auto = 'on';
	const update = () => {
		if (target.dataset.auto === 'on') target.value = make();
	};
	root.addEventListener('input', (event) => {
		if (event.target === target) target.dataset.auto = target.value ? 'off' : 'on';
		else if (event.target.form === source.form) update();
	});
	return {
		reset: () => {
			target.dataset.auto = 'on';
		},
		keep: () => {
			target.dataset.auto = target.value ? 'off' : 'on';
		},
	};
}

export { autoFill, datalist, decorate, field, getValue, setValue };
