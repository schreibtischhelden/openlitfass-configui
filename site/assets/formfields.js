/* openLitfass config: the fields of the :::form blocks. markdown-pages.js
   renders the forms (field names are the labels in lower case, spaces as
   "_"); the functions here read and write them by name, alone or by the
   field descriptors of assets/descriptors.js. */
import { el } from './elements.js';
import { parseIcon } from './iconpaths.js';
import { getPath, isEmpty, setPath } from './objects.js';
import { joinLines, splitLines, splitList } from './strings.js';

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

/* the value as typed, for keys where surrounding spaces matter */
function getRawValue(root, name) {
	const f = field(root, name);
	return f ? f.value : undefined;
}

function readObject(root, descs) {
	const obj = {};
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	descs.forEach((d) => {
		if (d.type === 'meta') return;
		const raw = d.type === 'raw' ? getRawValue(root, d.name) : getValue(root, d.name);
		if (raw === undefined) return;
		let value;
		switch (d.type) {
			case 'int':
				value = raw === '' ? undefined : parseInt(raw, 10);
				break;
			case 'number':
				value = raw === '' ? undefined : Number(raw);
				break;
			case 'list':
				value = splitList(raw);
				break;
			case 'lines':
				value = splitLines(raw);
				break;
			case 'intlist':
				value = splitList(raw)
					.map((n) => parseInt(n, 10))
					.filter((n) => !Number.isNaN(n));
				break;
			case 'icon':
				value = parseIcon(raw).paths;
				break;
			case 'bool':
				value = raw.length ? true : undefined;
				break;
			case 'boolon':
				value = raw.length ? undefined : false;
				break;
			case 'choices':
				value = raw.slice();
				break;
			case 'flags':
				Object.keys(d.flags).forEach((label) => {
					if (raw.indexOf(label) >= 0) setPath(obj, d.flags[label], true);
				});
				return;
			default:
				value = raw;
		}
		if (typeof value === 'number' && Number.isNaN(value)) value = undefined;
		if (!isEmpty(value)) setPath(obj, d.key || d.name, value);
	});
	return obj;
}

function writeObject(root, descs, obj) {
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	descs.forEach((d) => {
		if (d.type === 'meta') return;
		if (d.type === 'flags') {
			setValue(
				root,
				d.name,
				Object.keys(d.flags).filter((label) => getPath(obj, d.flags[label]) === true),
			);
			return;
		}
		const value = getPath(obj, d.key || d.name);
		switch (d.type) {
			case 'list':
			case 'intlist':
				setValue(root, d.name, Array.isArray(value) ? value.join(', ') : value);
				break;
			case 'lines':
				setValue(root, d.name, Array.isArray(value) ? joinLines(value) : value);
				break;
			case 'icon':
				setValue(root, d.name, Array.isArray(value) ? value.join('\n') : value);
				break;
			case 'bool':
				setValue(root, d.name, value === true ? fields(root, d.name).map((c) => c.value) : []);
				break;
			case 'boolon':
				setValue(root, d.name, value === false ? [] : fields(root, d.name).map((c) => c.value));
				break;
			case 'choices':
				setValue(root, d.name, Array.isArray(value) ? value : []);
				break;
			default:
				setValue(root, d.name, value);
		}
	});
}

/* hints, placeholders, extra attributes and datalists from the descriptors */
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

/* the parent element of a form field's label/input pair */
function formOf(root, name) {
	const f = field(root, name);
	return f ? f.form : null;
}

export {
	autoFill,
	datalist,
	decorate,
	field,
	fields,
	formOf,
	getRawValue,
	getValue,
	readObject,
	setValue,
	writeObject,
};
