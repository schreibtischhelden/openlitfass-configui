/* Every control of the form builder (site/assets/form/controls/), in a form
   with one field. */
import { DAYS, readRows, writeRows } from '../../site/assets/hoursrows.js';
import { pageSchema } from '../../site/assets/schema/pagekinds.js';
import { eq, ok, test } from '../sourcetest/harness.js';
import { errorsOf, openRow, press, schemaOf, settle, type, withForm } from './helpers.js';

/* a form whose only key is `x` */
const withField = (node, entry, use, options) =>
	withForm(schemaOf({ x: node }, { x: entry }), options, (form) => use(form, form.find('x')));
const fileOf = (form) => form.content().file;

/* control, type, entry, value of the file, how the input shows it, what the
   user types and what is saved then */
/** @type {[string, any, any, any, string, string, any][]} */
const INPUTS = [
	['text', 's', {}, ' a ', ' a ', ' b ', 'b'],
	['text', 's', { raw: true }, 'a', 'a', ' / ', ' / '],
	['textarea', 's', {}, 'a\nb', 'a\nb', 'c\nd\n', 'c\nd'],
	['number', 'i', {}, 3, '3', '4', 4],
	['number', 'f', {}, 1.5, '1.5', '-0.25', -0.25],
	['select', 's', { choices: ['a', 'b'] }, 'a', 'a', 'b', 'b'],
	['lines', { l: 's' }, {}, ['a', ' b'], 'a\n b', 'c\n\n d ', ['c', 'd']],
	['lines', { l: 'i' }, {}, [1, 2], '1\n2', '3\n-4', [3, -4]],
	['icon', { l: 's' }, {}, ['M0 0', 'M1 1'], 'M0 0\nM1 1', '<svg><path d="M2 2"/></svg>', ['M2 2']],
	['colour', 's', {}, '#ABCDEF', '#ABCDEF', 'teal', 'teal'],
];

INPUTS.forEach(([control, node, more, value, shown, typed, saved]) => {
	test(`form control ${control}: ${JSON.stringify(value)} is shown, kept and changed`, () =>
		withField(node, { control, ...more }, (form, input) => {
			// Arrange
			form.load({ x: value });
			eq([input.value, fileOf(form)], [shown, { x: value }]);
			// Act
			type(input, typed);
			// Assert
			eq(fileOf(form), { x: saved });
			type(input, '');
			eq(fileOf(form), {});
		}));

	test(`form control ${control}: the input has its path as name and a visible label`, () =>
		withField(node, { control, required: true, ...more }, (_form, input) => {
			eq([input.name, input.labels.length, input.labels[0].textContent], ['x', 1, 'x (required)']);
			ok(input.required, 'not required');
		}));
});

test('form control text: suggestions and the limit of the length', () =>
	withField(
		's',
		{ control: 'text', maxLength: 5, suggest: 'categories' },
		(form, input) => {
			form.load({ x: 'a' });
			eq(input.maxLength, 5);
			eq(
				[...input.list.options].map((option) => option.value),
				['a', 'b'],
			);
		},
		{ suggestions: { categories: (file) => [file.x, 'b'].filter(Boolean) } },
	));
test('form control text: a date has the input of the browser', () =>
	withField('s', { control: 'text', format: 'date' }, (form, input) => {
		form.load({ x: '2026-05-01' });
		eq([input.type, input.value], ['date', '2026-05-01']);
		type(input, '2026-05-02');
		eq(fileOf(form), { x: '2026-05-02' });
	}));

test('form control text: what is no time is shown as it stands in the file', () =>
	withField('s', { control: 'text', format: 'time' }, (form, input) => {
		form.load({ x: '24:00' });
		eq([input.type, input.value, fileOf(form)], ['text', '24:00', { x: '24:00' }]);
		form.load({ x: '19:30' });
		eq([input.type, input.value], ['time', '19:30']);
	}));

test('form control number: the limits and the step follow from the schema', () =>
	withField('f', { control: 'number', min: 1, max: 5 }, (_form, input) => {
		eq([input.min, input.max, input.step], ['1', '5', 'any']);
	}));

test('form control number: a text in the file stays as it is', () =>
	withField('i', { control: 'number' }, (form, input) => {
		form.load({ x: 'many' });
		eq([input.value, fileOf(form)], ['', { x: 'many' }]);
	}));

test('form control checkbox: shows the default and saves what differs from it', () =>
	withField('b', { control: 'checkbox', default: true }, (form, input) => {
		form.load({});
		eq([input.checked, fileOf(form)], [true, {}]);
		input.click();
		eq(fileOf(form), { x: false });
		input.click();
		eq(fileOf(form), {});
	}));

test('form control checkbox: an explicit default stays in the file', () =>
	withField('b', { control: 'checkbox' }, (form, input) => {
		form.load({ x: false });
		eq([input.checked, input.labels[0].textContent, fileOf(form)], [false, 'x', { x: false }]);
	}));

test('form control select: the default is offered as the empty choice', () =>
	withField('s', { control: 'select', choices: ['a', 'b'], default: 'a' }, (_form, input) => {
		eq(
			[...input.options].map((option) => option.text),
			['Default (a)', 'a', 'b'],
		);
	}));

test('form control select: a value that is no choice is kept and offered', () =>
	withField('s', { control: 'select', choices: ['a'] }, (form, input) => {
		form.load({ x: 'old' });
		eq([input.value, fileOf(form)], ['old', { x: 'old' }]);
		form.load({ x: 'a' });
		eq(
			[...input.options].map((option) => option.value),
			['', 'a'],
		);
	}));

test('form control select and choices: with anyCase, a choice in another case is known and kept', async () => {
	await withField('s', { control: 'select', choices: ['a', 'b'], anyCase: true }, (form, input) => {
		form.load({ x: ' A' }, { reveal: true });
		eq([input.value, input.options.length, fileOf(form), errorsOf(form.element)], ['a', 3, { x: ' A' }, []]);
		type(input, 'b');
		eq(fileOf(form), { x: 'b' });
	});
	await withField({ l: 's' }, { control: 'choices', choices: ['a', 'b'], anyCase: true }, (form) => {
		form.load({ x: ['A '] });
		const boxes = [...form.element.querySelectorAll('input')];
		eq([boxes.map((box) => box.checked), fileOf(form)], [[true, false], { x: ['A '] }]);
		boxes[1].click();
		eq(fileOf(form), { x: ['a', 'b'] });
	});
	await withField('s', { control: 'select', choices: ['a'] }, (form) => {
		form.load({ x: 'A' }, { reveal: true });
		eq(errorsOf(form.element).length, 1);
	});
});

test('form control choices: keeps the order of the file until it is changed', () =>
	withField({ l: 's' }, { control: 'choices', choices: ['a', 'b', 'c'] }, (form) => {
		form.load({ x: ['c', 'a', 'z'] });
		eq(fileOf(form), { x: ['c', 'a', 'z'] });
		const boxes = [...form.element.querySelectorAll('input')];
		eq(
			boxes.map((box) => [box.labels[0].textContent, box.checked]),
			[
				['a', true],
				['b', false],
				['c', true],
				['z', true],
			],
		);
		boxes[1].click();
		eq(fileOf(form), { x: ['a', 'b', 'c', 'z'] });
	}));

test('form control lines: with commas, entries are shown and read comma-separated', () =>
	withField({ l: 's' }, { control: 'lines', commas: true }, async (form, input) => {
		form.load({ x: ['a', 'b'] });
		eq(input.value, 'a, b');
		type(input, 'c, d,, e\nf ');
		eq(form.content().file, { x: ['c', 'd', 'e', 'f'] });
	}));

test('form control lines: what is no whole number is reported', () =>
	withField({ l: 'i' }, { control: 'lines' }, async (form, input) => {
		type(input, '1\ntwo');
		eq(
			form.problems().map(({ text }) => text),
			['Enter whole numbers for “x”, one per line.'],
		);
	}));

test('form control icon: previews the paths', () =>
	withField({ l: 's' }, { control: 'icon' }, (form) => {
		form.load({ x: ['M0 0', 'M1 1'] });
		eq(form.element.querySelectorAll('.cfg-icon-preview path').length, 2);
	}));

test('form control colour: the picker and the text follow each other', () =>
	withField('s', { control: 'colour' }, (form, input) => {
		const picker = form.element.querySelector('input[type="color"]');
		type(input, '#aabbcc');
		eq(picker.value, '#aabbcc');
		type(picker, '#112233');
		eq([input.value, fileOf(form)], ['#112233', { x: '#112233' }]);
	}));

const AREA = { control: 'object', fields: { lat: { control: 'number' }, lng: { control: 'number' } } };
const AREA_NODE = { o: { lat: 'f', lng: 'f' } };

test('form control object: a group with a legend; without values it is left out', () =>
	withField(AREA_NODE, AREA, (form) => {
		form.load({ x: { lat: 1, more: 2 } });
		eq(form.element.querySelector('fieldset legend').textContent, 'x');
		eq(form.find('x.lng').name, 'x.lng');
		type(form.find('x.lng'), '3');
		eq(fileOf(form), { x: { lat: 1, lng: 3, more: 2 } });
		form.load({});
		eq(fileOf(form), {});
	}));

const ROWS = {
	control: 'list',
	item: { fields: { id: { control: 'text', required: true, unique: true }, note: { control: 'text' } } },
};
const ROWS_NODE = { l: { o: { id: 's', note: 's' } } };

test('form control list: entries are added, edited and moved and keep unknown keys', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		form.load({ x: [{ id: 'a', extra: 1 }, { id: 'b' }] });
		const id = form.element.querySelector('[name="x.*.id"]');
		// add
		type(id, 'c');
		press(form.element, 'Add entry');
		eq(fileOf(form).x, [{ id: 'a', extra: 1 }, { id: 'b' }, { id: 'c' }]);
		eq(id.value, '');
		// edit
		openRow(form.element, 'a');
		eq(id.value, 'a');
		type(id, 'd');
		press(form.element, 'Save changes');
		// move
		openRow(form.element, 'd');
		press(form.element, 'Move “d” down');
		eq(fileOf(form).x, [{ id: 'b' }, { id: 'd', extra: 1 }, { id: 'c' }]);
		eq(document.activeElement.getAttribute('aria-label'), 'Move “d” down');
	}));

test('form control list: an entry with a problem is not saved', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		form.load({ x: [{ id: 'a' }] });
		const id = form.element.querySelector('[name="x.*.id"]');
		eq(errorsOf(form.element), []);
		form.element.querySelector('.cfg-add').click();
		press(form.element, 'Add entry');
		eq(errorsOf(form.element), ['Enter “x.*.id”.']);
		eq([id.getAttribute('aria-invalid'), document.activeElement === id], ['true', true]);
		type(id, 'a');
		form.update();
		eq(errorsOf(form.element), ['Choose another “x.*.id”: there is already an entry “a”.']);
		press(form.element, 'Add entry');
		eq(fileOf(form).x, [{ id: 'a' }]);
		// opening another one does not drop what was typed
		openRow(form.element, 'a');
		eq(errorsOf(form.element), ['Choose another “x.*.id”: there is already an entry “a”.']);
		press(form.element, 'Cancel');
		openRow(form.element, 'a');
		eq(errorsOf(form.element), []);
	}));

test('form control list: Enter in an input saves the entry', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		const id = form.element.querySelector('[name="x.*.id"]');
		type(id, 'a');
		id.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
		eq(fileOf(form), { x: [{ id: 'a' }] });
	}));

test('form control list: the page gives columns and hears of new names', async () => {
	const renames = [];
	const lists = {
		x: {
			columns: [{ label: 'Name', render: ({ value }) => value.id }],
			renamed: (from, to, form) => {
				renames.push([from, to, form.at('x').get().length]);
				return 'Noted.';
			},
		},
	};
	await withField(
		ROWS_NODE,
		ROWS,
		(form) => {
			form.load({ x: [{ id: 'a' }] });
			openRow(form.element, 'a');
			type(form.element.querySelector('[name="x.*.id"]'), 'b');
			press(form.element, 'Save changes');
			eq(renames, [['a', 'b', 1]]);
			eq(form.element.querySelector('.cfg-message').textContent, 'Saved “b”. Noted.');
			eq(form.element.querySelector('.cfg-row-name').textContent, 'b');
		},
		{ lists },
	);
});

const SUMMARY = [
	{ label: 'Name', render: ({ value }) => value.id },
	{ label: 'Note', render: ({ value }) => value.note || '' },
];
const MARKED = { label: 'Used in', always: true, render: ({ value }) => (value.note ? 'used in 1 file' : 'not used') };

[
	['without', SUMMARY, ['a Note: n', 'b']],
	['with', [...SUMMARY, MARKED], ['a Note: n used in 1 file', 'b not used']],
].forEach(([how, columns, expected]) => {
	test(`form control list: what a row says ${how} a column shown always`, () =>
		withField(
			ROWS_NODE,
			ROWS,
			(form) => {
				form.load({ x: [{ id: 'a', note: 'n' }, { id: 'b' }] });
				const rows = [...form.element.querySelectorAll('.cfg-row')];
				eq(
					rows.map((row) => row.textContent.replace(/\s+/g, ' ').trim()),
					expected,
				);
			},
			{ lists: { x: { columns } } },
		));
});

test('form control list: the page can change rows and write the table again', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		form.load({ x: [{ id: 'a' }] });
		const list = form.at('x');
		list.get()[0].value.note = 'new';
		list.render();
		ok(list.element.textContent.includes('new'));
		eq(fileOf(form).x, [{ id: 'a', note: 'new' }]);
	}));

const NESTED = { control: 'list', item: { fields: { id: { control: 'text' }, rows: ROWS } } };

test('form control list: a list in an entry has to be finished first', () =>
	withField({ l: { o: { id: 's', rows: ROWS_NODE } } }, NESTED, (form) => {
		type(form.element.querySelector('[name="x.*.id"]'), 'outer');
		type(form.element.querySelector('[name="x.*.rows.*.id"]'), 'inner');
		const [inner, outer] = [...form.element.querySelectorAll('button')].filter((b) =>
			b.matches('.cfg-actions .cfg-primary'),
		);
		outer.click();
		eq(fileOf(form), {});
		inner.click();
		outer.click();
		eq(fileOf(form), { x: [{ id: 'outer', rows: [{ id: 'inner' }] }] });
	}));

test('form control map: texts by name, renamed without losing their place', () =>
	withField({ m: 's' }, { control: 'map', value: { control: 'text' } }, (form) => {
		form.load({ x: { a: '1', b: '2' } });
		openRow(form.element, 'a');
		type(form.element.querySelector('[name="x.key"]'), 'c');
		type(form.element.querySelector('[name="x.*"]'), '3');
		press(form.element, 'Save changes');
		eq(JSON.stringify(fileOf(form)), '{"x":{"c":"3","b":"2"}}');
	}));

test('form control map: a name is needed and stands once', () =>
	withField({ m: 's' }, { control: 'map', value: { control: 'text' } }, (form) => {
		form.load({ x: { a: '1' } });
		const name = form.element.querySelector('[name="x.key"]');
		type(form.element.querySelector('[name="x.*"]'), '2');
		press(form.element, 'Add entry');
		eq(errorsOf(form.element), ['Enter “Name”.']);
		type(name, 'a');
		press(form.element, 'Add entry');
		eq(errorsOf(form.element), ['Choose another “Name”: there is already an entry “a”.']);
		eq(fileOf(form), { x: { a: '1' } });
	}));

test('form control map: objects with a short form', () =>
	withField(
		{ m: { c: { selector: 's', all: 'b' } } },
		{
			control: 'map',
			value: {
				control: 'object',
				short: 'selector',
				fields: { selector: { control: 'text' }, all: { control: 'checkbox' } },
			},
		},
		(form) => {
			form.load({ x: { title: 'h1' } });
			openRow(form.element, 'title');
			eq(form.element.querySelector('[name="x.*.selector"]').value, 'h1');
			form.element.querySelector('[name="x.*.all"]').click();
			press(form.element, 'Save changes');
			eq(fileOf(form), { x: { title: { selector: 'h1', all: true } } });
		},
	));

/* a widget for two keys, as a page would write it */
function pairWidget(fields, { changed }) {
	const element = document.createElement('div');
	/** @type {[string, HTMLInputElement][]} */
	const inputs = Object.keys(fields).map((key) => {
		const input = Object.assign(document.createElement('input'), { ariaLabel: key });
		element.append(input);
		return [key, input];
	});
	return {
		element,
		get: () => Object.fromEntries(inputs.map(([key, input]) => [key, input.value]).filter(([, value]) => value)),
		set(values) {
			for (const [key, input] of inputs) input.value = values[key] || '';
			changed();
		},
		find: (rest) => inputs.find(([key]) => key === rest)?.[1] || null,
	};
}

test('form control custom: a widget for two keys', () => {
	const custom = { control: 'custom', widget: 'pair' };
	return withForm(
		schemaOf({ a: 's', b: 's' }, { a: { ...custom, required: true }, b: custom }),
		{ widgets: { pair: pairWidget } },
		(form) => {
			eq(form.element.querySelectorAll('fieldset').length, 1);
			form.load({ b: '2' }, { reveal: true });
			eq(errorsOf(form.element), ['Enter “a”.']);
			eq(form.find('b').ariaLabel, 'b');
			type(form.find('a'), '1');
			eq([fileOf(form), errorsOf(form.element).length], [{ a: '1', b: '2' }, 1]);
			form.update();
			eq(errorsOf(form.element), []);
		},
	);
});

test('form control custom: marks its inputs only once the message is shown', () => {
	/** @type {string[][]} */
	const marked = [];
	const widget = (fields, tools) => ({
		...pairWidget(fields, tools),
		show: (items) => marked.push(items.map(({ rest }) => rest)),
	});
	return withForm(
		schemaOf({ a: 's' }, { a: { control: 'custom', widget: 'one', required: true } }),
		{ widgets: { one: widget } },
		(form) => {
			eq([marked.at(-1), errorsOf(form.element).length], [[], 0]);
			form.load({}, { reveal: true });
			eq([marked.at(-1), errorsOf(form.element).length], [['a'], 1]);
		},
	);
});

test('form control custom: an input of a widget can stand for no value', () => {
	const widget = (fields, tools) => ({
		...pairWidget(fields, tools),
		broken: () => [{ rest: 'a', text: 'Not finished.', blocks: true }],
	});
	return withForm(
		schemaOf({ a: 's' }, { a: { control: 'custom', widget: 'one', required: true } }),
		{ widgets: { one: widget } },
		(form) =>
			eq(
				form.problems().map(({ path, text }) => [path, text]),
				[['a', 'Not finished.']],
			),
	);
});

test('form control custom: an unknown widget fails when the form is built', async () => {
	let message = '';
	try {
		await withField('s', { control: 'custom', widget: 'gone' }, settle);
	} catch (e) {
		message = e.message;
	}
	eq(message, 'x: the page registers no widget “gone”');
});

const ids = (form) => fileOf(form).x.map(({ id }) => id);
const rowNames = (form) =>
	[...form.element.querySelectorAll('.cfg-rows > li:not([hidden]) .cfg-row-name')].map((node) => node.textContent);

test('form control list: one entry is open at a time, below its row', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		form.load({ x: [{ id: 'a' }, { id: 'b' }] });
		const rows = () => [...form.element.querySelectorAll('.cfg-row')].map((row) => row.getAttribute('aria-expanded'));
		openRow(form.element, 'a');
		eq(rows(), ['true', 'false']);
		openRow(form.element, 'b');
		eq(rows(), ['false', 'true']);
		openRow(form.element, 'b');
		eq(rows(), ['false', 'false']);
	}));

test('form control list: a removed entry can be brought back', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		form.load({ x: [{ id: 'a', extra: 1 }, { id: 'b' }] });
		openRow(form.element, 'a');
		press(form.element, 'Remove “a”');
		eq(ids(form), ['b']);
		eq(form.element.querySelector('.cfg-notice span').textContent, 'Removed “a”.');
		eq(document.activeElement.textContent, 'Undo');
		press(form.element, 'Undo');
		eq(fileOf(form).x, [{ id: 'a', extra: 1 }, { id: 'b' }]);
		eq(form.element.querySelector('.cfg-notice').hidden, true);
	}));

test('form control list: a long list has a field to find entries', () =>
	withField(ROWS_NODE, ROWS, (form) => {
		const many = Array.from({ length: 21 }, (_, i) => ({ id: `entry ${i + 1}` }));
		form.load({ x: many.slice(0, 3) });
		const bar = form.element.querySelector('.cfg-find');
		eq(bar.hidden, true);
		form.load({ x: many });
		eq(bar.hidden, false);
		const search = bar.querySelector('input');
		type(search, 'entry 2');
		eq(
			[rowNames(form), bar.querySelector('.cfg-find-hits').textContent],
			[['entry 2', 'entry 20', 'entry 21'], '3 of 21'],
		);
		type(search, 'gone');
		eq(rowNames(form), []);
		eq(bar.querySelector('p').textContent, 'Nothing matches “gone”. Clear the search to see all 21.');
		press(bar, 'Clear search');
		eq([search.value, rowNames(form).length], ['', 21]);
	}));

/* an object of which a file has a few keys */
const RULES_NODE = { o: { title: { o: { path: 's', regex: 's' } }, day: { o: { path: 's', format: 's' } } } };
const RULE_ENTRY = { control: 'object', fields: { path: { control: 'text' }, regex: { control: 'text' } } };
const RULES = {
	control: 'members',
	fields: {
		title: RULE_ENTRY,
		day: { control: 'object', fields: { path: { control: 'text' }, format: { control: 'text' } } },
	},
};

test('form control members: the keys of the file are entries; the others can be picked', () =>
	withField(RULES_NODE, RULES, (form) => {
		// Arrange
		const file = { x: { title: { path: 'a', regex: 'b', more: 1 } } };
		form.load(file);
		eq([fileOf(form), rowNames(form)], [file, ['title']]);
		// Act: what both keys have goes along
		openRow(form.element, 'title');
		type(form.find('x.title.path'), 'c');
		const key = form.element.querySelector('[name="x.key"]');
		eq(
			[...key.options].map((option) => option.value),
			['', 'title', 'day'],
		);
		type(key, 'day');
		eq(form.element.querySelector('[name="x.day.path"]').value, 'c');
		type(key, 'title');
		press(form.element, 'Save changes');
		// Assert
		eq(fileOf(form), { x: { title: { path: 'c', more: 1 } } });
		const buttons = [...form.element.querySelectorAll('.cfg-entry button:not([hidden])')];
		eq(
			buttons.map((node) => node.textContent).filter((text) => /[↑↓]/.test(text)),
			[],
		);
	}));

test('form control members: a key without a value or a second time is not taken', () =>
	withField(RULES_NODE, RULES, (form) => {
		form.load({ x: { title: { path: 'a' } } });
		form.element.querySelector('.cfg-add').click();
		const key = form.element.querySelector('[name="x.key"]');
		type(key, 'day');
		press(form.element.querySelector('.cfg-entry'), 'Add entry');
		eq(document.activeElement.getAttribute('name'), 'x.day.path');
		type(key, 'title');
		press(form.element.querySelector('.cfg-entry'), 'Add entry');
		ok(errorsOf(form.element).some((text) => text.includes('already an entry “title”')));
		eq(fileOf(form), { x: { title: { path: 'a' } } });
		type(key, 'day');
		type(form.element.querySelector('[name="x.day.format"]'), 'f');
		press(form.element.querySelector('.cfg-entry'), 'Add entry');
		eq(fileOf(form), { x: { title: { path: 'a' }, day: { format: 'f' } } });
	}));

test('form control number: 0 is no mistake where the core reads it as not set', () =>
	withField('i', { control: 'number', min: 1, max: 9, zeroUnset: true }, (form) => {
		const texts = (x) => {
			form.load({ x }, { reveal: true });
			return form.problems().length;
		};
		eq([texts(0), texts(-1), texts(10)], [0, 1, 1]);
	}));

test('form: conditions see the value the page gives for a key without one', () =>
	withForm(
		schemaOf(
			{ kind: 's', preset: 's', x: 's' },
			{
				kind: { control: 'text' },
				preset: { control: 'text' },
				x: { control: 'text', when: { key: 'kind', in: ['a'] } },
			},
		),
		{ given: ({ preset }) => (preset ? { kind: 'a' } : {}) },
		(form) => {
			const hidden = () => form.at('x').element.hidden;
			form.load({ preset: 'p', x: '1' });
			eq([hidden(), form.content()], [false, { file: { preset: 'p', x: '1' }, leftOut: [] }]);
			form.load({ preset: 'p', kind: 'b', x: '1' });
			eq([hidden(), form.content().leftOut], [true, ['x']]);
			form.load({ x: '1' });
			eq([hidden(), form.content().leftOut], [true, ['x']]);
		},
	));

test('form control select: the empty choice has a text of its own if there is one', () =>
	withForm(pageSchema('compose'), {}, (form) => {
		const textOfEmpty = (name) => /** @type {HTMLSelectElement} */ (form.find(name)).options[0].text;
		eq(textOfEmpty('static_pages'), 'As in instance.json');
		eq(textOfEmpty('update_check'), 'Default: on');
		eq(textOfEmpty('restart_policy'), 'Default (Unless stopped by hand)');
	}));

test('hours rows: plain rules are read and written as the same text', () => {
	for (const text of [
		'Mo-Fr 10:00-18:00; Sa 10:00-14:00; PH off',
		'Mo,Tu 09:00-12:00,14:00-18:00; Fr-Su,PH 10:00-24:00',
		'Mo-We,Sa,Su off',
	])
		eq(writeRows(readRows(text)), text);
});

test('hours rows: other ways to write the same are read, the rest is not', () => {
	eq(writeRows(readRows('mo – we 9:00 - 17:00;')), 'Mo-We 9:00-17:00');
	eq(writeRows(readRows('Su-Tu closed')), 'Mo,Tu,Su off');
	eq(readRows('10:00-18:00')[0].days, DAYS.slice(0, 7));
	for (const text of ['Apr-Oct Mo 10:00-18:00', '24/7', 'Mo off "x"', 'Mo 10:00-12:00, Tu 14:00-16:00', 'whenever'])
		eq(readRows(text), null);
});

const withHours = (use) => withField('s', { control: 'hours' }, use);
const boxOf = (form, label) =>
	[...form.element.querySelectorAll('.cfg-hours label')].find((node) => node.textContent === label).control;

test('form control hours: a value is shown as rows, kept as it is and rewritten only when changed', () =>
	withHours((form) => {
		form.load({ x: 'mo-fr 10:00-18:00' });
		eq(fileOf(form), { x: 'mo-fr 10:00-18:00' });
		ok(boxOf(form, 'Fri').checked && !boxOf(form, 'Sat').checked, 'wrong days');
		boxOf(form, 'Sat').click();
		eq(fileOf(form), { x: 'Mo-Sa 10:00-18:00' });
	}));

test('form control hours: rows are added, closed and removed, an incomplete one says what it lacks', () =>
	withHours((form) => {
		form.load({});
		press(form.element, 'Add opening times');
		eq(fileOf(form), {});
		boxOf(form, 'Sun').click();
		eq(
			form.update().map((problem) => problem.text),
			['Enter “From” and “Until” of opening times 1 as hours and minutes, for example 09:00.'],
		);
		boxOf(form, 'Closed').click();
		eq(fileOf(form), { x: 'Su off' });
		press(form.element, 'Remove opening times 1');
		eq(fileOf(form), {});
	}));

test('form control hours: a text the rows cannot show is edited as text', () =>
	withHours((form) => {
		form.load({ x: 'Apr-Oct Mo 10:00-18:00' });
		const input = form.element.querySelector('input[type="text"]');
		eq([input.value, input.name], ['Apr-Oct Mo 10:00-18:00', 'x']);
		const rows = [...form.element.querySelectorAll('button')].find((node) => node.textContent === 'Edit as rows');
		eq(rows.getAttribute('aria-disabled'), 'true');
		type(input, 'Mo 10:00-18:00');
		rows.click();
		ok(boxOf(form, 'Mon').checked, 'no rows');
		press(form.element, 'Edit as text');
		eq(fileOf(form), { x: 'Mo 10:00-18:00' });
	}));
