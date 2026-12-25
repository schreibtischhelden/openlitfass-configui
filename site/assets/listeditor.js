/* openLitfass config: the list editor. One form edits one entry of a list;
   the entries are shown in a table below it. The form is one of the :::form
   blocks, or any object that reads and writes an entry (`Entry`), such as
   the entry of a form built from the schema (assets/form/). */
import { topKeys } from './descriptors.js';
import { button, el } from './elements.js';
import { decorate, formOf, readObject, writeObject } from './formfields.js';
import { clash, keepUnknownKeys, move, objectsOf } from './listitems.js';

/**
 * What edits one entry. `read` gives the entry of the form, made from the
 * one it replaces ({} for a new one).
 *
 * @typedef {object} Entry
 * @property {HTMLElement} element
 * @property {HTMLButtonElement | null} submit
 * @property {(previous: any) => any} read
 * @property {(item: any) => void} write
 * @property {() => void} clear
 */

/* the entry in a :::form block, by its field descriptors */
function describedEntry(form, descs) {
	decorate(form, descs);
	return {
		element: form,
		submit: form.querySelector('button[type="submit"]'),
		read: (previous) => keepUnknownKeys(readObject(form, descs), previous, topKeys(descs)),
		write: (item) => {
			form.reset();
			writeObject(form, descs, item);
			form.dispatchEvent(new CustomEvent('cfg:filled'));
		},
		clear: () => form.reset(),
	};
}

const nameOf = (ed, item) => (ed.opts.nameOf ? ed.opts.nameOf(item) : item[ed.opts.key]);

function labelOf(ed, item, i) {
	return (ed.opts.label ? ed.opts.label(item) : nameOf(ed, item)) || `#${i + 1}`;
}

function focusFirst(form) {
	const first = form.querySelector('input:not([hidden] *), textarea:not([hidden] *), select:not([hidden] *)');
	if (first) first.focus();
}

function stopEditing(ed) {
	const { entry } = ed;
	ed.editing = -1;
	entry.clear();
	if (entry.submit) entry.submit.textContent = ed.addText;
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

/* the focus stays on the button that moved the entry, so that it can be
   pressed again */
function moveEntry(ed, from, to, action) {
	if (to < 0 || to >= ed.items.length) return;
	ed.editing = move(ed.items, from, to, ed.editing);
	changed(ed);
	ed.rows[to][action].focus();
}

function editEntry(ed, i) {
	const { entry, opts } = ed;
	const item = ed.items[i];
	ed.editing = i;
	entry.write(item);
	if (opts.onEdit) opts.onEdit(item);
	if (entry.submit) entry.submit.textContent = 'Save changes';
	ed.cancel.hidden = false;
	ed.message.textContent = `Editing “${labelOf(ed, item, i)}”.`;
	entry.element.scrollIntoView({ block: 'start' });
	focusFirst(entry.element);
}

function removeEntry(ed, i) {
	const label = labelOf(ed, ed.items[i], i);
	const note = ed.opts.removeNote ? ed.opts.removeNote(ed.items[i]) : '';
	if (!window.confirm(`Remove “${label}”?${note ? `\n\n${note}` : ''}`)) return;
	ed.items.splice(i, 1);
	if (ed.editing === i) stopEditing(ed);
	else if (ed.editing > i) ed.editing--;
	changed(ed);
	const next = ed.rows[Math.min(i, ed.rows.length - 1)];
	if (next) next.edit.focus();
	else focusFirst(ed.entry.element);
}

function rowActions(ed, i, label) {
	const up = button('↑', () => moveEntry(ed, i, i - 1, 'up'), 'cfg-link');
	const down = button('↓', () => moveEntry(ed, i, i + 1, 'down'), 'cfg-link');
	const edit = button('Edit', () => editEntry(ed, i), 'cfg-link');
	const remove = button('Remove', () => removeEntry(ed, i), 'cfg-link cfg-danger');
	up.setAttribute('aria-label', `Move “${label}” up`);
	down.setAttribute('aria-label', `Move “${label}” down`);
	edit.setAttribute('aria-label', `Edit “${label}”`);
	remove.setAttribute('aria-label', `Remove “${label}”`);
	if (ed.opts.id) edit.id = `${ed.opts.id}-edit-${i}`;
	return { up, down, edit, cell: el('td', { class: 'cfg-row-actions' }, [edit, up, down, remove]) };
}

function row(ed, item, i) {
	const cells = ed.opts.columns.map((c) => {
		const content = c.render(item);
		return el('td', {}, [typeof content === 'string' ? content : content || '']);
	});
	const actions = rowActions(ed, i, labelOf(ed, item, i));
	return { ...actions, element: el('tr', {}, cells.concat([actions.cell])), problem: null };
}

/* shows what is wrong with an entry in its row */
function markRow(row, texts) {
	row.problem?.remove();
	row.problem = null;
	row.edit.removeAttribute('aria-describedby');
	if (!texts?.length) return;
	row.problem = el('p', { class: 'cfg-error', id: `${row.edit.id}-error`, text: texts.join(' ') });
	(row.element.querySelector('td:not(:has(> svg:only-child))') || row.cell).appendChild(row.problem);
	row.edit.setAttribute('aria-describedby', row.problem.id);
}

function render(ed) {
	ed.container.textContent = '';
	ed.rows = ed.items.map((item, i) => row(ed, item, i));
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
		ed.rows.map((r) => r.element),
	);
	ed.container.appendChild(el('table', {}, [el('thead', {}, [head]), body]));
	ed.rows.forEach((r, i) => {
		markRow(r, ed.marks[i]);
	});
}

function mark(ed, marks) {
	if (JSON.stringify(marks) === JSON.stringify(ed.marks)) return;
	ed.marks = marks;
	ed.rows.forEach((r, i) => {
		markRow(r, marks[i]);
	});
}

/* why the entry of the form cannot be taken over, '' if it can */
function entryProblem(ed, item) {
	const key = ed.opts.key;
	if (clash(ed.items, item, key, ed.editing) >= 0) return `There is already an entry “${item[key]}”.`;
	return ed.opts.check ? ed.opts.check(item, ed.entry.element) : '';
}

function submitEntry(ed) {
	const { opts, entry } = ed;
	const previous = ed.editing >= 0 ? ed.items[ed.editing] : {};
	let item = entry.read(previous);
	// adds what the form itself does not hold
	if (opts.finish) item = opts.finish(item, previous);
	const problem = entryProblem(ed, item);
	if (problem) {
		ed.message.textContent = problem;
		return;
	}
	const oldName = ed.editing >= 0 && (opts.key || opts.nameOf) ? nameOf(ed, previous) : undefined;
	const newName = nameOf(ed, item);
	if (ed.editing >= 0) ed.items[ed.editing] = item;
	else ed.items.push(item);
	stopEditing(ed);
	const renamed = oldName !== undefined && oldName !== newName && opts.onRename;
	const note = renamed ? opts.onRename(oldName, newName, ed.items) || '' : '';
	ed.message.textContent = `Saved “${labelOf(ed, item, ed.items.indexOf(item))}”.${note ? ` ${note}` : ''}`;
	changed(ed);
	focusFirst(entry.element);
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
function editorOf(ctx, opts, entry) {
	const { element, submit } = entry;
	const ed = {
		ctx: ctx,
		opts: opts,
		entry: entry,
		items: [],
		rows: [],
		/* per entry, what is wrong with it */
		marks: [],
		editing: -1,
		addText: submit ? submit.textContent : 'Add',
		cancel: button('Cancel', () => {
			stopEditing(ed);
			focusFirst(element);
		}),
		message: el('p', { class: 'cfg-message', role: 'status' }),
		container: el('div', { class: 'cfg-list' }),
	};
	ed.cancel.hidden = true;
	if (submit) submit.insertAdjacentElement('afterend', ed.cancel);
	element.appendChild(ed.message);
	element.insertAdjacentElement('afterend', ed.container);
	return ed;
}

function entryOf(ctx, opts) {
	if (opts.entry) return opts.entry;
	const form = formOf(ctx.main, opts.anchor);
	return form && describedEntry(form, opts.descs);
}

/**
 * Turns the form that holds the field `opts.anchor`, or `opts.entry`, into
 * the editor of a list. `opts`: descs (the fields of an entry) or entry, key
 * (the field that names an entry, null for none) or nameOf(item), label,
 * empty, columns, id (for the ids of the rows), and the hooks check, finish,
 * onChange, onEdit, onReset, onRename and removeNote.
 *
 * `mark(texts)` shows texts at the entries, `edit(i)` opens one,
 * `editButton(i)` is the button that does; `editing()` is the index of the
 * open one, -1 for a new one.
 *
 * @returns {{ render: () => void, items: () => any[], set: (list: any) => void, submit: () => void,
 *   mark: (texts: string[][]) => void, edit: (i: number) => void, editing: () => number,
 *   editButton: (i: number) => HTMLElement | null } | null} null without the form
 */
function listEditor(ctx, opts) {
	const entry = entryOf(ctx, opts);
	if (!entry) return null;
	const ed = editorOf(ctx, opts, entry);
	entry.element.addEventListener('mdp:form-submit', (event) => {
		event.stopPropagation();
		submitEntry(ed);
	});
	render(ed);
	return {
		render: () => render(ed),
		items: () => ed.items.slice(),
		set: (list) => setEntries(ed, list),
		submit: () => submitEntry(ed),
		mark: (texts) => mark(ed, texts),
		edit: (i) => editEntry(ed, i),
		editing: () => ed.editing,
		editButton: (i) => ed.rows[i]?.edit || null,
	};
}

export { listEditor };
