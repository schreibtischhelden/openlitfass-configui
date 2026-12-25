/* openLitfass config: the list editor. One form edits one entry of a list;
   the entries are shown in a table below it. */
import { topKeys } from './descriptors.js';
import { button, el } from './elements.js';
import { decorate, formOf, readObject, writeObject } from './formfields.js';

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
function listEditor(ctx, opts) {
	const form = formOf(ctx.main, opts.anchor);
	if (!form) return null;
	const items = [];
	let editing = -1;
	const submit = form.querySelector('button[type="submit"]');
	const addText = submit ? submit.textContent : 'Add';
	const cancel = button('Cancel', () => stopEditing());
	cancel.hidden = true;
	if (submit) submit.insertAdjacentElement('afterend', cancel);
	const message = el('p', { class: 'cfg-message', role: 'status' });
	form.appendChild(message);
	const container = el('div', { class: 'cfg-list' });
	form.insertAdjacentElement('afterend', container);
	decorate(form, opts.descs);

	function labelOf(item, i) {
		return (opts.label ? opts.label(item) : item[opts.key]) || `#${i + 1}`;
	}

	function stopEditing() {
		editing = -1;
		form.reset();
		if (submit) submit.textContent = addText;
		cancel.hidden = true;
		message.textContent = '';
		if (opts.onReset) opts.onReset();
	}

	function move(from, to) {
		if (to < 0 || to >= items.length) return;
		items.splice(to, 0, items.splice(from, 1)[0]);
		if (editing === from) editing = to;
		else if (editing === to) editing = from;
		changed();
	}

	function changed() {
		ctx.touched = true;
		render();
		if (opts.onChange) opts.onChange(items);
		ctx.refresh();
	}

	function render() {
		container.textContent = '';
		if (!items.length) {
			container.appendChild(el('p', { class: 'cfg-empty', text: opts.empty }));
			return;
		}
		const head = el(
			'tr',
			{},
			opts.columns.map((c) => el('th', { scope: 'col', text: c.label })).concat([el('th', { scope: 'col', text: '' })]),
		);
		const body = el('tbody');
		items.forEach((item, i) => {
			const cells = opts.columns.map((c) => {
				const content = c.render(item);
				return el('td', {}, [typeof content === 'string' ? content : content || '']);
			});
			const label = labelOf(item, i);
			const actions = el('td', { class: 'cfg-row-actions' }, [
				button(
					'Edit',
					() => {
						editing = i;
						form.reset();
						writeObject(form, opts.descs, item);
						form.dispatchEvent(new CustomEvent('cfg:filled'));
						if (opts.onEdit) opts.onEdit(item);
						if (submit) submit.textContent = 'Save changes';
						cancel.hidden = false;
						message.textContent = `Editing “${label}”.`;
						form.scrollIntoView({ block: 'start' });
						const first = form.querySelector('input, textarea, select');
						if (first) first.focus();
					},
					'cfg-link',
				),
				button('↑', () => move(i, i - 1), 'cfg-link'),
				button('↓', () => move(i, i + 1), 'cfg-link'),
				button(
					'Remove',
					// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
					() => {
						const note = opts.removeNote ? opts.removeNote(item) : '';
						if (!window.confirm(`Remove “${label}”?${note ? `\n\n${note}` : ''}`)) return;
						items.splice(i, 1);
						if (editing === i) stopEditing();
						else if (editing > i) editing--;
						changed();
					},
					'cfg-link cfg-danger',
				),
			]);
			actions.querySelectorAll('button')[1].setAttribute('aria-label', `Move “${label}” up`);
			actions.querySelectorAll('button')[2].setAttribute('aria-label', `Move “${label}” down`);
			body.appendChild(el('tr', {}, cells.concat([actions])));
		});
		container.appendChild(el('table', {}, [el('thead', {}, [head]), body]));
	}

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	form.addEventListener('mdp:form-submit', (event) => {
		event.stopPropagation();
		const previous = editing >= 0 ? items[editing] : {};
		let item = readObject(form, opts.descs);
		// keys this form does not know (from an imported file) are kept
		const known = topKeys(opts.descs);
		Object.keys(previous).forEach((key) => {
			if (known.indexOf(key) < 0) item[key] = previous[key];
		});
		// adds what the form itself does not hold
		if (opts.finish) item = opts.finish(item, previous);
		const clash = opts.key ? items.findIndex((other, i) => i !== editing && other[opts.key] === item[opts.key]) : -1;
		if (clash >= 0) {
			message.textContent = `There is already an entry “${item[opts.key]}”.`;
			return;
		}
		const problem = opts.check ? opts.check(item, form) : '';
		if (problem) {
			message.textContent = problem;
			return;
		}
		const oldKey = editing >= 0 && opts.key ? previous[opts.key] : undefined;
		if (editing >= 0) items[editing] = item;
		else items.push(item);
		stopEditing();
		let note = '';
		if (oldKey !== undefined && oldKey !== item[opts.key] && opts.onRename)
			note = opts.onRename(oldKey, item[opts.key], items) || '';
		message.textContent = `Saved “${labelOf(item, items.indexOf(item))}”.${note ? ` ${note}` : ''}`;
		changed();
		const first = form.querySelector('input, textarea, select');
		if (first) first.focus();
	});

	render();
	return {
		render: render,
		items: () => items.slice(),
		set: (list) => {
			items.length = 0;
			(Array.isArray(list) ? list : []).forEach((item) => {
				if (item && typeof item === 'object') items.push(item);
			});
			stopEditing();
			render();
			if (opts.onChange) opts.onChange(items);
		},
	};
}

export { listEditor };
