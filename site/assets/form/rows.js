/* The entries of a list or map as rows: one per entry with its name and one
   value, opened in place one at a time. The one form of an entry moves into
   the row that is open; a new entry has it above the button that asks for
   one. A removed entry can be brought back. */
import { button, el } from '../elements.js';
import { move } from '../listitems.js';
import { t } from '../texts/t.js';
import { findBar } from './find.js';
import { openAround } from './sections.js';

/** @typedef {import('../schema/values.js').Row} Row */

/**
 * What a list says about its rows. `read` gives the entry of the form, made
 * from the one it replaces; `check` why it cannot be saved, '' if it can.
 *
 * @typedef {object} RowOptions
 * @property {string} id What the ids of the rows start with.
 * @property {HTMLElement} entry The fields of an entry.
 * @property {(previous: any) => any} read
 * @property {(row: any) => void} write
 * @property {() => void} clear
 * @property {(row: any) => string} nameOf
 * @property {(row: any) => { pictures: Node[], value: string, additions: string[] }} summaryOf
 * @property {string} empty
 * @property {string} addText
 * @property {() => string} check
 * @property {() => void} changed The list is another one.
 * @property {() => void} opened A new entry is asked for.
 * @property {(row: any) => void} edited An entry of the list is opened.
 * @property {() => void} closed
 * @property {((from: string, to: string) => string | void) | undefined} [renamed]
 * @property {((row: any) => string) | undefined} [removeNote]
 * @property {boolean} [sorted] The file has an order of its own: no buttons to move an entry.
 */

const FOCUSABLE = 'input:not([hidden] *), textarea:not([hidden] *), select:not([hidden] *)';

const quotedName = (options, row, index) => options.nameOf(row) || `#${index + 1}`;

class Rows {
	/** @type {any[]} */
	items = [];
	/** @type {string[][]} per entry, what is wrong with it */
	marks = [];
	/** the index of the open entry, -1 without one */
	editing = -1;
	/** whether the form of a new entry is open */
	adding = false;
	/** the form as it was opened, to tell whether there is something to save */
	opened = '';
	/** @type {{ row: any, index: number, note: string } | null} */
	removed = null;
	/** @type {{ item: HTMLElement, button: HTMLButtonElement, problem: HTMLElement | null }[]} */
	rows = [];

	/** @param {RowOptions} options */
	constructor(options) {
		this.options = options;
		this.submit = button(options.addText, () => this.save(), 'cfg-button cfg-primary');
		this.up = button('↑', () => this.moveBy(-1, this.up));
		this.down = button('↓', () => this.moveBy(1, this.down));
		this.remove = button('', () => this.drop(), 'cfg-button cfg-danger');
		const cancel = button(t('form.list.cancel'), () => this.cancel());
		this.cancelButton = cancel;
		this.panel = el('div', { class: 'cfg-form cfg-entry', hidden: '' }, [
			options.entry,
			el('div', { class: 'cfg-actions' }, [this.submit, cancel, this.up, this.down, this.remove]),
		]);
		this.notice = el('p', { class: 'cfg-notice', hidden: '' });
		this.find = findBar(() => this.filter());
		this.empty = el('p', { class: 'cfg-empty', text: options.empty });
		this.list = el('ul', { class: 'cfg-rows' });
		this.newEntry = el('div', {}, [this.panel]);
		this.add = button(options.addText, () => this.openNew(), 'cfg-button cfg-add');
		this.message = el('p', { class: 'cfg-message', role: 'status' });
		this.element = el('div', { class: 'cfg-rows-box' }, [
			this.notice,
			this.find.element,
			this.empty,
			this.list,
			this.newEntry,
			this.add,
			this.message,
		]);
	}

	get isOpen() {
		return this.adding || this.editing >= 0;
	}

	/** what the form holds that is not in the list */
	get isChanged() {
		return this.isOpen && JSON.stringify(this.options.read({})) !== this.opened;
	}

	/** puts the form away, without saving */
	stop() {
		this.editing = -1;
		this.adding = false;
		this.options.clear();
		this.panel.hidden = true;
		this.newEntry.append(this.panel);
		this.message.textContent = '';
		for (const { button: opener } of this.rows) opener.setAttribute('aria-expanded', 'false');
		this.add.hidden = false;
		this.options.closed();
	}

	/** shows the form for a new entry (-1) or for the one at `index` */
	show(index) {
		const isNew = index < 0;
		this.editing = index;
		this.adding = isNew;
		if (isNew) this.options.clear();
		else this.options.write(this.items[index]);
		this.opened = JSON.stringify(this.options.read({}));
		this.panel.hidden = false;
		this.add.hidden = isNew;
		this.submit.textContent = isNew ? this.options.addText : t('form.list.save');
		for (const node of [this.up, this.down]) node.hidden = isNew || !!this.options.sorted;
		this.remove.hidden = isNew;
		if (!isNew) this.label(index);
		this.place();
		this.message.textContent = '';
	}

	/* names the buttons of the open entry after it */
	label(index) {
		const name = quotedName(this.options, this.items[index], index);
		this.up.setAttribute('aria-label', t('form.list.up', { name }));
		this.down.setAttribute('aria-label', t('form.list.down', { name }));
		this.remove.textContent = t('form.list.remove', { name });
	}

	/* puts the form into the row of the open entry */
	place() {
		const row = this.rows[this.editing];
		if (row) row.item.append(this.panel);
		else this.newEntry.append(this.panel);
		for (const [i, { button: opener }] of this.rows.entries()) {
			opener.setAttribute('aria-expanded', String(i === this.editing));
		}
		this.filter();
	}

	focusForm() {
		/** @type {HTMLElement | null} */
		const first = this.panel.querySelector(FOCUSABLE);
		openAround(first);
		first?.focus();
	}

	focusRow(index) {
		const next = this.rows[Math.min(index, this.rows.length - 1)];
		if (next) next.button.focus();
		else this.add.focus();
	}

	/** saves what is open, if it was changed; false if that fails */
	leave() {
		if (this.isChanged) return this.save();
		if (this.isOpen) this.stop();
		return true;
	}

	openNew() {
		if (this.isOpen && !this.leave()) return;
		this.show(-1);
		this.options.opened();
		this.focusForm();
	}

	edit(index) {
		if (this.editing === index) return;
		if (this.isOpen && !this.leave()) return;
		this.show(index);
		this.options.edited(this.items[index]);
		this.rows[index]?.item.scrollIntoView({ block: 'start' });
		this.focusForm();
	}

	/* a row is pressed: it opens, and the open one closes */
	toggle(index) {
		if (this.editing !== index) return this.edit(index);
		if (this.leave()) this.rows[index]?.button.focus();
	}

	cancel() {
		const index = this.editing;
		this.stop();
		if (index >= 0) this.focusRow(index);
		else this.add.focus();
	}

	/** takes the entry of the form into the list; false if it cannot be */
	save() {
		const { options, items } = this;
		const index = this.editing;
		const previous = index >= 0 ? items[index] : {};
		const item = options.read(previous);
		const problem = options.check();
		if (problem) {
			this.message.textContent = problem;
			return false;
		}
		const oldName = index >= 0 ? options.nameOf(previous) : undefined;
		const newName = options.nameOf(item);
		const at = index >= 0 ? index : items.length;
		items[at] = item;
		this.stop();
		const isRenamed = oldName !== undefined && oldName !== newName;
		const note = (isRenamed && options.renamed?.(/** @type {string} */ (oldName), newName)) || '';
		this.removed = null;
		this.changed();
		const saved = t('form.list.saved', { name: quotedName(options, item, at) });
		if (index >= 0) {
			this.focusRow(at);
		} else {
			// the form stays open for the next new entry
			this.show(-1);
			this.options.opened();
			this.focusForm();
		}
		this.message.textContent = note ? `${saved} ${note}` : saved;
		return true;
	}

	moveBy(step, from) {
		const at = this.editing;
		const to = at + step;
		if (at < 0 || to < 0 || to >= this.items.length) return;
		this.editing = move(this.items, at, to, at);
		this.removed = null;
		this.changed();
		this.label(this.editing);
		from.focus();
	}

	drop() {
		const index = this.editing;
		const row = this.items[index];
		if (!row) return;
		const note = this.options.removeNote?.(row) || '';
		this.stop();
		this.items.splice(index, 1);
		this.removed = { row, index, note };
		this.changed();
		/** @type {HTMLElement | null} */ (this.notice.querySelector('button'))?.focus();
	}

	restore() {
		const { row, index } = /** @type {NonNullable<Rows['removed']>} */ (this.removed);
		this.removed = null;
		this.items.splice(index, 0, row);
		this.changed();
		this.focusRow(index);
	}

	changed() {
		this.render();
		this.options.changed();
	}

	/* "Removed …" with "Undo" */
	renderNotice() {
		const { removed } = this;
		this.notice.hidden = !removed;
		this.notice.textContent = '';
		if (!removed) return;
		const name = quotedName(this.options, removed.row, removed.index);
		const said = [t('form.list.removed', { name }), removed.note].filter(Boolean).join(' ');
		this.notice.append(
			el('span', { text: said }),
			button(t('form.list.undo'), () => this.restore()),
		);
	}

	row(item, index) {
		const { pictures, value, additions } = this.options.summaryOf(item);
		const id = `${this.options.id}-edit-${index}`;
		const opener = /** @type {HTMLButtonElement} */ (
			el('button', { type: 'button', class: 'cfg-row', id, 'aria-expanded': 'false' }, [
				...pictures,
				el('span', { class: 'cfg-row-name', text: quotedName(this.options, item, index) }),
				' ',
				el('span', { class: 'cfg-row-value', text: value }),
				...additions.flatMap((text) => [' ', el('span', { class: 'cfg-row-always', text })]),
			])
		);
		opener.addEventListener('click', () => this.toggle(index));
		return { item: el('li', {}, [opener]), button: opener, problem: null };
	}

	render() {
		this.newEntry.append(this.panel);
		this.rows = this.items.map((item, i) => this.row(item, i));
		this.list.textContent = '';
		this.list.append(...this.rows.map((row) => row.item));
		this.empty.hidden = this.items.length > 0;
		this.list.hidden = !this.items.length;
		this.renderNotice();
		this.rows.forEach((row, i) => markRow(row, this.marks[i]));
		this.place();
	}

	filter() {
		this.find.apply(
			this.rows.map((row) => row.item),
			this.rows.map((row) => row.button.textContent || ''),
			this.editing,
		);
	}

	/** shows what is wrong with an entry below its row */
	mark(marks) {
		if (JSON.stringify(marks) === JSON.stringify(this.marks)) return;
		this.marks = marks;
		this.rows.forEach((row, i) => markRow(row, marks[i]));
	}

	set(list) {
		this.items = list.filter((item) => item && typeof item === 'object');
		this.removed = null;
		this.find.clear();
		this.stop();
		this.render();
	}
}

function markRow(row, texts) {
	row.problem?.remove();
	row.problem = null;
	row.button.removeAttribute('aria-describedby');
	if (!texts?.length) return;
	row.problem = el('p', { class: 'cfg-error', id: `${row.button.id}-error`, text: texts.join(' ') });
	row.button.after(row.problem);
	row.button.setAttribute('aria-describedby', row.problem.id);
}

/**
 * The rows of a list. `edit(i)` opens an entry, `editButton(i)` is its row,
 * `editing()` the index of the open one, -1 without one.
 *
 * @param {RowOptions} options
 */
export function createRows(options) {
	const rows = new Rows(options);
	rows.render();
	return {
		element: rows.element,
		panel: rows.panel,
		submit: () => {
			rows.save();
		},
		items: () => rows.items.slice(),
		render: () => rows.render(),
		set: (list) => rows.set(list),
		edit: (index) => rows.edit(index),
		editing: () => rows.editing,
		editButton: (index) => rows.rows[index]?.button || null,
		mark: (marks) => rows.mark(marks),
	};
}
