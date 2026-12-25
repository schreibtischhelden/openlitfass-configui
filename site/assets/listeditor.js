/* openLitfass config: the list editor. One form edits one entry of a list;
   the entries are shown in a table below it. */
import { topKeys } from './descriptors.js';
import { button, el } from './elements.js';
import { decorate, formOf, readObject, writeObject } from './formfields.js';
import { clash, keepUnknownKeys, move, objectsOf } from './listitems.js';

function labelOf(ed, item, i) {
	return (ed.opts.label ? ed.opts.label(item) : item[ed.opts.key]) || `#${i + 1}`;
}

function focusFirst(form) {
	const first = form.querySelector('input, textarea, select');
	if (first) first.focus();
}

function stopEditing(ed) {
	ed.editing = -1;
	ed.form.reset();
	if (ed.submit) ed.submit.textContent = ed.addText;
	ed.cancel.hidden = true;
	ed.message.textContent = '';
	if (ed.opts.onReset) ed.opts.onReset();
}

function changed(ed) {
	ed.ctx.touched = true;
	render(ed);
	if (ed.opts.onChange) ed.opts.onChange(ed.items);
	ed.ctx.refresh();
}

function moveEntry(ed, from, to) {
	if (to < 0 || to >= ed.items.length) return;
	ed.editing = move(ed.items, from, to, ed.editing);
	changed(ed);
}

function editEntry(ed, i, label) {
	const item = ed.items[i];
	ed.editing = i;
	ed.form.reset();
	writeObject(ed.form, ed.opts.descs, item);
	ed.form.dispatchEvent(new CustomEvent('cfg:filled'));
	if (ed.opts.onEdit) ed.opts.onEdit(item);
	if (ed.submit) ed.submit.textContent = 'Save changes';
	ed.cancel.hidden = false;
	ed.message.textContent = `Editing “${label}”.`;
	ed.form.scrollIntoView({ block: 'start' });
	focusFirst(ed.form);
}

function removeEntry(ed, i, label) {
	const note = ed.opts.removeNote ? ed.opts.removeNote(ed.items[i]) : '';
	if (!window.confirm(`Remove “${label}”?${note ? `\n\n${note}` : ''}`)) return;
	ed.items.splice(i, 1);
	if (ed.editing === i) stopEditing(ed);
	else if (ed.editing > i) ed.editing--;
	changed(ed);
}

function rowActions(ed, i, label) {
	const up = button('↑', () => moveEntry(ed, i, i - 1), 'cfg-link');
	const down = button('↓', () => moveEntry(ed, i, i + 1), 'cfg-link');
	up.setAttribute('aria-label', `Move “${label}” up`);
	down.setAttribute('aria-label', `Move “${label}” down`);
	return el('td', { class: 'cfg-row-actions' }, [
		button('Edit', () => editEntry(ed, i, label), 'cfg-link'),
		up,
		down,
		button('Remove', () => removeEntry(ed, i, label), 'cfg-link cfg-danger'),
	]);
}

function row(ed, item, i) {
	const cells = ed.opts.columns.map((c) => {
		const content = c.render(item);
		return el('td', {}, [typeof content === 'string' ? content : content || '']);
	});
	return el('tr', {}, cells.concat([rowActions(ed, i, labelOf(ed, item, i))]));
}

function render(ed) {
	ed.container.textContent = '';
	if (!ed.items.length) {
		ed.container.appendChild(el('p', { class: 'cfg-empty', text: ed.opts.empty }));
		return;
	}
	const head = el(
		'tr',
		{},
		ed.opts.columns
			.map((c) => el('th', { scope: 'col', text: c.label }))
			.concat([el('th', { scope: 'col', text: '' })]),
	);
	const body = el(
		'tbody',
		{},
		ed.items.map((item, i) => row(ed, item, i)),
	);
	ed.container.appendChild(el('table', {}, [el('thead', {}, [head]), body]));
}

/* why the entry of the form cannot be taken over, '' if it can */
function entryProblem(ed, item) {
	const key = ed.opts.key;
	if (clash(ed.items, item, key, ed.editing) >= 0) return `There is already an entry “${item[key]}”.`;
	return ed.opts.check ? ed.opts.check(item, ed.form) : '';
}

function submitEntry(ed, event) {
	event.stopPropagation();
	const opts = ed.opts;
	const previous = ed.editing >= 0 ? ed.items[ed.editing] : {};
	let item = keepUnknownKeys(readObject(ed.form, opts.descs), previous, topKeys(opts.descs));
	// adds what the form itself does not hold
	if (opts.finish) item = opts.finish(item, previous);
	const problem = entryProblem(ed, item);
	if (problem) {
		ed.message.textContent = problem;
		return;
	}
	const oldKey = ed.editing >= 0 && opts.key ? previous[opts.key] : undefined;
	if (ed.editing >= 0) ed.items[ed.editing] = item;
	else ed.items.push(item);
	stopEditing(ed);
	const renamed = oldKey !== undefined && oldKey !== item[opts.key] && opts.onRename;
	const note = renamed ? opts.onRename(oldKey, item[opts.key], ed.items) || '' : '';
	ed.message.textContent = `Saved “${labelOf(ed, item, ed.items.indexOf(item))}”.${note ? ` ${note}` : ''}`;
	changed(ed);
	focusFirst(ed.form);
}

function setEntries(ed, list) {
	ed.items.length = 0;
	ed.items.push(...objectsOf(list));
	stopEditing(ed);
	render(ed);
	if (ed.opts.onChange) ed.opts.onChange(ed.items);
}

/* the editor's elements around the form: the Cancel button after the
   submit button, the message in the form, the list after it */
function editorOf(ctx, opts, form) {
	const submit = form.querySelector('button[type="submit"]');
	const ed = {
		ctx: ctx,
		opts: opts,
		form: form,
		items: [],
		editing: -1,
		submit: submit,
		addText: submit ? submit.textContent : 'Add',
		cancel: button('Cancel', () => stopEditing(ed)),
		message: el('p', { class: 'cfg-message', role: 'status' }),
		container: el('div', { class: 'cfg-list' }),
	};
	ed.cancel.hidden = true;
	if (submit) submit.insertAdjacentElement('afterend', ed.cancel);
	form.appendChild(ed.message);
	form.insertAdjacentElement('afterend', ed.container);
	decorate(form, opts.descs);
	return ed;
}

/**
 * Turns the form that holds the field `opts.anchor` into the editor of a
 * list. `opts`: descs (the fields of an entry), key (the field that names
 * an entry, null for none), label, empty, columns, and the hooks check,
 * finish, onChange, onEdit, onReset, onRename and removeNote.
 *
 * @returns {{ render: () => void, items: () => any[], set: (list: any) => void } | null} null without the form
 */
function listEditor(ctx, opts) {
	const form = formOf(ctx.main, opts.anchor);
	if (!form) return null;
	const ed = editorOf(ctx, opts, form);
	form.addEventListener('mdp:form-submit', (event) => submitEntry(ed, event));
	render(ed);
	return {
		render: () => render(ed),
		items: () => ed.items.slice(),
		set: (list) => setEntries(ed, list),
	};
}

export { listEditor };
