/* What lists and maps share: the entries as rows and one form for one entry
   at a time (form/rows.js). The values are rows as in schema/values.js; a row
   keeps its `from` when it is edited or moved. */
import { el } from '../../elements.js';
import { iconPreview } from '../../iconfield.js';
import { isBlank } from '../../schema/values.js';
import { t } from '../../texts/t.js';
import { describe, idOf, requiredMark } from '../frame.js';
import { createRows } from '../rows.js';
import { openAround } from '../sections.js';
import { choiceLabel, hintOf, labelOf, textOf } from '../wording.js';

/** @typedef {import('../../schema/resolve.js').Field} Field */
/** @typedef {import('../../schema/values.js').Row} Row */
/** @typedef {import('../form.js').Context} Context */
/** @typedef {import('../form.js').Control} Control */
/** @typedef {import('../form.js').Scope} Scope */
/** @typedef {import('../form.js').Shown} Shown */

/**
 * What differs between a list and a map.
 *
 * @typedef {object} Parts
 * @property {HTMLElement} element The fields of an entry.
 * @property {Scope} scope The one of these fields, from `entryScope`.
 * @property {{ field: Field, pick: (row: Row) => any }[]} fields For the columns of the table.
 * @property {() => Row} read
 * @property {(row: Row) => void} write
 * @property {(row: Row) => string} nameOf
 * @property {(row: Row, others: Row[]) => Shown[]} problems What only the other entries can tell.
 * @property {(rest: string, rows: Row[]) => { index: number, rest: string } | null} into
 * @property {boolean} [sorted] The file has an order of its own, so the entries cannot be moved.
 * @property {Control & { arrange?: () => void }} control The fields of an entry as one control.
 */

const NEW = Object.freeze({ key: undefined, value: undefined });
const MAX_COLUMNS = 4;
const MAX_LENGTH = 40;
const COLUMN_CONTROLS = ['text', 'number', 'select', 'checkbox', 'icon', 'colour'];

/**
 * The scope of the entry that is being edited: its problems are those of the
 * file with the entry as it is in the form.
 *
 * @param {() => Record<string, any>} values
 * @returns {Scope}
 */
export const entryScope = (values) => ({ draft: true, revealed: false, values });

function cell(field, value) {
	if (field.control === 'icon') return iconPreview(Array.isArray(value) ? value : []);
	if (field.control === 'checkbox') return value ? t('form.yes') : '';
	return isBlank(value) ? '' : choiceLabel(field, value);
}

const columnsOf = (fields) =>
	fields
		.filter(({ field }) => COLUMN_CONTROLS.includes(field.control))
		.slice(0, MAX_COLUMNS)
		.map(({ field, pick }) => ({ label: labelOf(field), render: (row) => cell(field, pick(row)) }));

/* what a row says besides the name: the pictures of the columns without
   words, the first other column that has a value, and what the columns
   marked `always` say */
function rowSummary(columns, row, name) {
	const pictures = [];
	const additions = [];
	let value = '';
	for (const column of columns) {
		const shown = column.render(row);
		const text = String(typeof shown === 'string' ? shown : (shown?.textContent ?? '')).trim();
		if (column.always) {
			if (text) additions.push(text);
		} else if (!text) {
			if (shown instanceof Node) pictures.push(shown);
		} else if (!value && text !== name && text !== '–') {
			value = `${column.label}: ${text}`;
		}
	}
	return { pictures, value: value.length > MAX_LENGTH ? `${value.slice(0, MAX_LENGTH - 1)}…` : value, additions };
}

/* Enter in an input saves the entry, as in a form; an entry in an entry
   saves only itself */
function onEnter(element, submit) {
	element.addEventListener('keydown', (event) => {
		const { target } = event;
		if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented) return;
		if (!(target instanceof HTMLInputElement) || ['checkbox', 'color', 'search'].includes(target.type)) return;
		event.preventDefault();
		submit();
	});
}

/* the entry in the form, against those in the list */
class Draft {
	/** whether the user has tried to save the entry */
	tried = false;
	/** whether a problem keeps the entry from being saved */
	blocked = false;

	/** @param {Parts} parts @param {ReturnType<typeof createRows>} editor */
	constructor(parts, editor) {
		this.parts = parts;
		this.editor = editor;
	}

	/** where the entry stands in the list, or will stand */
	get index() {
		const { editor } = this;
		return editor.editing() >= 0 ? editor.editing() : editor.items().length;
	}

	/** whether there is something in the form that is not in the list yet */
	get begun() {
		const row = this.parts.read();
		return this.tried || this.editor.editing() >= 0 || !isBlank(row.key) || !isBlank(row.value);
	}

	/** the entries with the one in the form in its place */
	rows() {
		const rows = this.editor.items();
		if (this.begun) rows[this.index] = { ...rows[this.index], ...this.parts.read() };
		return rows;
	}

	/**
	 * What is wrong with the entry.
	 *
	 * @param {Shown[]} items The problems of `rows()`.
	 * @returns {Shown[]}
	 */
	problems(items) {
		if (!this.begun) return [];
		const { parts, index } = this;
		const rows = this.rows();
		const own = items.flatMap((item) => {
			const at = parts.into(item.rest, rows);
			return at?.index === index ? [{ ...item, rest: at.rest }] : [];
		});
		const others = rows.filter((_, i) => i !== index);
		const broken = parts.control.broken?.() || [];
		const isBroken = ({ rest }) => broken.some((item) => item.rest === rest);
		return [...parts.problems(rows[index], others), ...broken, ...own.filter((item) => !isBroken(item))];
	}
}

/* why the entry cannot be saved, '' if it can; shows all of its problems */
function refusal(draft, ctx) {
	const { parts } = draft;
	if (parts.control.pending?.()) return t('form.list.open');
	draft.tried = true;
	parts.scope.revealed = true;
	ctx.update();
	if (!draft.blocked) return '';
	const invalid = /** @type {HTMLElement | null} */ (parts.element.querySelector('[aria-invalid="true"]'));
	openAround(invalid);
	invalid?.focus();
	return t('form.list.notSaved');
}

/* the rows with the hooks the page has for this list */
function rowsOf(field, ctx, parts, { onChange, onNew, onOpen, onClose, check }) {
	const hooks = ctx.lists[field.path] || {};
	const columns = () => hooks.columns || columnsOf(parts.fields);
	return createRows({
		id: idOf(field.path),
		entry: parts.element,
		read: (previous) => ({ ...previous, ...parts.read() }),
		write: parts.write,
		clear: () => parts.write(NEW),
		nameOf: parts.nameOf,
		sorted: parts.sorted,
		summaryOf: (row) => rowSummary(columns(), row, parts.nameOf(row)),
		empty: textOf(field, 'empty') || t('form.list.empty'),
		addText: textOf(field, 'add') || t('form.list.add'),
		check,
		changed: onChange,
		opened: onNew,
		edited(row) {
			hooks.opened?.(row, ctx.form);
			onOpen();
		},
		closed() {
			hooks.closed?.(ctx.form);
			onClose();
		},
		renamed: hooks.renamed && ((from, to) => hooks.renamed(from, to, ctx.form)),
		removeNote: hooks.removeNote && ((row) => hooks.removeNote(row, ctx.form)),
	});
}

/* label, hint, the form of an entry and the line for problems of the list */
function boxOf(field, element) {
	const id = idOf(field.path);
	const label = labelOf(field);
	const hint = hintOf(field);
	const error = el('p', { class: 'cfg-error', id: `${id}-error`, hidden: '' });
	const box = el('div', { class: 'cfg-entries', id, role: 'group', 'aria-labelledby': `${id}-label` }, [
		el('p', { class: 'cfg-label cfg-entries-label', id: `${id}-label` }, [label, ...requiredMark(field)]),
		...(hint ? [el('p', { class: 'cfg-hint', id: `${id}-hint`, text: hint })] : []),
		error,
		element,
	]);
	if (hint) describe(box, `${id}-hint`, true);
	const show = (texts) => {
		const text = texts.join(' ');
		if (error.textContent !== text) error.textContent = text;
		error.hidden = !text;
		describe(box, error.id, !!text);
	};
	return { box, show };
}

/* per entry, the texts of its problems */
function byEntry(items, rows, parts) {
	const texts = rows.map(() => []);
	for (const item of items) {
		const at = parts.into(item.rest, rows);
		if (at) texts[at.index]?.push(item.text);
	}
	return texts;
}

/**
 * @param {Field} field
 * @param {Context} ctx
 * @param {Scope} scope
 * @param {Parts} parts
 * @returns {Control}
 */
export function entries(field, ctx, scope, parts) {
	let changed = false;
	const editor = rowsOf(field, ctx, parts, {
		check: () => refusal(draft, ctx),
		onChange() {
			changed = true;
			ctx.changed();
		},
		onNew() {
			ctx.update();
			parts.control.arrange?.();
		},
		onOpen() {
			parts.scope.revealed = true;
			ctx.update();
			parts.control.arrange?.();
		},
		onClose() {
			draft.tried = false;
			parts.scope.revealed = false;
			ctx.update();
		},
	});
	const { box, show: showOwn } = boxOf(field, editor.element);
	const draft = new Draft(parts, editor);
	onEnter(editor.panel, editor.submit);

	return {
		element: box,
		wide: true,
		get: () => (ctx.drafts ? draft.rows() : editor.items()),
		set(rows) {
			changed = false;
			editor.set(Array.isArray(rows) ? rows : []);
		},
		show(saved, drafted) {
			const own = scope.draft ? drafted : saved;
			const problems = draft.problems(drafted);
			draft.blocked = problems.some((item) => item.blocks);
			parts.control.show(problems, problems);
			editor.mark(byEntry(own, editor.items(), parts));
			showOwn(changed || scope.revealed ? own.filter(({ rest }) => !rest).map(({ text }) => text) : []);
		},
		find(rest, open) {
			const at = parts.into(rest, editor.items());
			if (!at) return parts.control.find('', false);
			if (editor.editing() !== at.index) {
				if (!open) return editor.editButton(at.index);
				editor.edit(at.index);
			}
			return parts.control.find(at.rest, open);
		},
		refresh: (file) => parts.control.refresh?.(file),
		render: editor.render,
		pending: () => draft.begun,
		// an entry that is not finished is not part of the file
		broken: () => [],
	};
}
