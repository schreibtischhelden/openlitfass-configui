/* openLitfass config: the inputs of a page by their name, their suggestions,
   and fields that follow others. */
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

export { autoFill, datalist, field, getValue };
