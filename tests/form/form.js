/* The form as a whole (site/assets/form/form.js): sections, conditions, when
   problems are shown, and what the page asks it. */
import { resolve } from '../../site/assets/schema/resolve.js';
import { eq, ok, test } from '../sourcetest/harness.js';
import { errorsOf, openRow, press, schemaOf, settle, type, withForm } from './helpers.js';

const SECTIONS = [
	{ id: 'main', open: true },
	{ id: 'web', when: { key: 'type', in: ['web'] } },
];
const schema = schemaOf(
	{ type: 's', name: 's', url: 's', port: 'i', old: 's' },
	{
		type: { section: 'main', control: 'select', choices: ['web', 'file'], default: 'file' },
		name: { section: 'main', control: 'text', required: true },
		old: { section: 'main', control: 'text', deprecated: true },
		url: { section: 'web', control: 'text', required: true },
		port: { section: 'web', control: 'number', when: { key: 'url', in: ['x'] } },
	},
	{ sections: SECTIONS },
);
const shown = (form) =>
	[...form.element.querySelectorAll('input, select')]
		.filter((input) => !input.closest('[hidden]'))
		.map((input) => input.name);

test('form: sections stand in their order with a heading', () =>
	withForm(schema, {}, (form) => {
		eq(
			[...form.element.querySelectorAll('details')].map((s) => [s.dataset.section, s.querySelector('h2').textContent]),
			[
				['main', 'main'],
				['web', 'web'],
			],
		);
	}));

test('form: conditions show and hide sections and fields', () =>
	withForm(schema, {}, (form) => {
		form.load({});
		eq(shown(form), ['type', 'name']);
		form.load({ type: 'web' });
		eq(shown(form), ['type', 'name', 'url']);
		type(form.find('url'), 'x');
		form.update();
		eq(shown(form), ['type', 'name', 'url', 'port']);
	}));

test('form: a deprecated field shows only when the file has it', () =>
	withForm(schema, {}, (form) => {
		form.load({ old: 'x' });
		eq(shown(form), ['type', 'name', 'old']);
	}));

test('form: a field a condition hides is left out and noted', () =>
	withForm(schema, {}, (form) => {
		form.load({ type: 'file', name: 'n', url: 'x' });
		eq(form.content(), { file: { type: 'file', name: 'n' }, leftOut: ['url'] });
		eq(form.notes().length, 1);
	}));

test('form: a section says whether it holds values and problems', () =>
	withForm(schema, {}, (form) => {
		const states = () => form.sections.map(({ state }) => [state.hidden, state.filled, state.problems]);
		form.load({});
		eq(states(), [
			[false, false, 1],
			[true, false, 0],
		]);
		form.load({ type: 'web', name: 'n' });
		eq(states(), [
			[false, true, 0],
			[false, false, 1],
		]);
		eq(form.section('web').element.dataset.problems, '1');
	}));

test('form: an untouched form shows no problems, a loaded file shows them at once', () =>
	withForm(schema, {}, (form) => {
		form.load({});
		eq([errorsOf(form.element), form.problems().length], [[], 1]);
		eq(form.find('name').getAttribute('aria-invalid'), 'false');
		form.load({ type: 'web' }, { reveal: true });
		eq(errorsOf(form.element), ['Enter “name”.', 'Enter “url”.']);
	}));

test('form: a field shows its problem once it was left, and loses it while typing', () =>
	withForm(schema, {}, async (form) => {
		const name = form.find('name');
		form.load({});
		// only passed through
		name.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		await settle();
		eq(errorsOf(form.element), []);
		// changed and left empty
		type(name, 'n');
		type(name, '');
		name.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		await settle();
		eq(errorsOf(form.element), ['Enter “name”.']);
		const described = document.getElementById(name.getAttribute('aria-describedby'));
		eq([name.getAttribute('aria-invalid'), described.textContent], ['true', 'Enter “name”.']);
		type(name, 'n');
		form.update();
		eq([errorsOf(form.element), name.getAttribute('aria-invalid')], [[], 'false']);
	}));

test('form: a problem waits for the mouse button, so that the click is not lost', () =>
	withForm(schema, {}, async (form) => {
		const name = form.find('name');
		form.load({});
		type(name, '');
		form.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		name.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		await settle();
		eq(errorsOf(form.element), []);
		window.dispatchEvent(new PointerEvent('pointerup'));
		await settle();
		eq(errorsOf(form.element), ['Enter “name”.']);
	}));

const LIST = schemaOf(
	{ rows: { l: { o: { id: 's', to: 's' } } } },
	{ rows: { control: 'list', item: { fields: { id: { control: 'text' }, to: { control: 'text' } } } } },
);
const rules = ({ rows = [] }) =>
	rows.flatMap(({ to }, i) => (to === 'gone' ? [{ path: `rows[${i}].to`, text: 'There is no “gone”.' }] : []));

test('form: the problem of an entry stands in its row and leads to its field', () =>
	withForm(LIST, { rules }, (form) => {
		form.load({ rows: [{ id: 'a' }, { id: 'b', to: 'gone' }] });
		const [problem] = form.problems();
		eq([problem.path, problem.text], ['rows[1].to', '“b”: There is no “gone”.']);
		eq(errorsOf(form.element.querySelectorAll('.cfg-rows > li')[1]), ['There is no “gone”.']);
		eq(problem.field.querySelector('.cfg-row-name').textContent, 'b');
		const input = problem.reveal();
		eq([input.name, input.value, input.getAttribute('aria-invalid')], ['rows.*.to', 'gone', 'true']);
	}));

test('form: a rule that does not block lets the entry be saved', () =>
	withForm(LIST, { rules }, (form) => {
		type(form.element.querySelector('[name="rows.*.to"]'), 'gone');
		form.element.querySelector('.cfg-primary').click();
		eq(form.content().file, { rows: [{ to: 'gone' }] });
	}));

test('form: extra fields come first in their section and are not in the file', () => {
	const extras = { file_name: { section: 'main', control: 'text', required: true, pattern: '[a-z]+' } };
	const seen = [];
	const options = {
		extras,
		rules: (_file, more) => {
			seen.push(more.file_name);
			return [];
		},
	};
	return withForm(schema, options, (form) => {
		form.load({ name: 'n' });
		eq(shown(form)[0], 'file_name');
		eq(
			form.problems().map(({ path }) => path),
			['file_name'],
		);
		form.setExtras({ file_name: 'a1' });
		eq(
			form.problems().map(({ path }) => path),
			['file_name'],
		);
		form.setExtras({ file_name: 'a' });
		eq([form.problems(), form.extras(), form.content().file], [[], { file_name: 'a' }, { name: 'n' }]);
		eq(seen.at(-1), 'a');
	});
});

test('form: a rule about the name of an entry of a map is shown at the name', () => {
	const lists = resolve(
		'lists',
		{ m: { l: 's' } },
		{
			sections: [{ id: 'all' }],
			root: { section: 'all', control: 'map', value: { control: 'lines' } },
		},
	);
	const rules = () => [{ path: 'b', text: 'Wrong.', ofName: true }];
	return withForm(lists, { rules }, (form) => {
		form.load({ b: ['2'] });
		openRow(form.element, 'b');
		eq(form.element.querySelector('[name="key"]').getAttribute('aria-invalid'), 'true');
		ok(form.element.querySelector('[name="*"]').getAttribute('aria-invalid') !== 'true');
	});
});

test('form: a file that is a map', () => {
	const lists = resolve(
		'lists',
		{ m: { l: 's' } },
		{
			sections: [{ id: 'all' }],
			root: { section: 'all', control: 'map', value: { control: 'lines' } },
		},
	);
	return withForm(lists, { rules: () => [{ path: 'b', text: 'Wrong.' }] }, (form) => {
		form.load({ a: ['1'], b: ['2'] });
		eq(form.content().file, { a: ['1'], b: ['2'] });
		eq(
			form.problems().map(({ field, text }) => [field.querySelector('.cfg-row-name').textContent, text]),
			[['b', '“b”: Wrong.']],
		);
		eq(form.at('').get().length, 2);
	});
});

test('form: the page sets keys without an input, depending on the loaded file', () => {
	const schema = schemaOf({ v: 's', x: 's' }, { v: { input: false, why: 'set by the page' }, x: { control: 'text' } });
	const fixed = (loaded) => (loaded?.x ? {} : { v: '2' });
	return withForm(schema, { fixed }, (form) => {
		eq(form.content().file, { v: '2' });
		form.load({ v: '1', x: 'a' });
		eq(form.content().file, { v: '1', x: 'a' });
		form.load({});
		eq(form.content().file, { v: '2' });
	});
});

const FOLDS = schemaOf(
	{ name: 's', days: 'i', note: 's', flag: 'b' },
	{
		name: { section: 'needed', control: 'text', required: true },
		days: { section: 'days', control: 'number', default: 30 },
		note: { section: 'note', control: 'text' },
		flag: { section: 'marked', control: 'checkbox' },
	},
	{ sections: [{ id: 'needed' }, { id: 'days' }, { id: 'note' }, { id: 'marked', open: true }] },
);
const opened = (form) => form.sections.filter(({ element }) => element.open).map(({ id }) => id);
const holds = (form, id) => form.section(id).element.querySelector('.cfg-section-holds').textContent;

test('form sections: open are those marked so, with a required field or a problem', () =>
	withForm(FOLDS, { rules: (file) => (file.note === 'bad' ? [{ path: 'note', text: 'Bad.' }] : []) }, (form) => {
		eq(opened(form), ['needed', 'marked']);
		form.load({ name: 'n', note: 'x' }, { reveal: true });
		eq(opened(form), ['needed', 'marked']);
		form.load({ name: 'n', note: 'bad' }, { reveal: true });
		eq(opened(form), ['needed', 'note', 'marked']);
		eq(form.section('note').element.querySelector('.cfg-section-problems').textContent, '1 problem');
	}));

test('form sections: the summary says what a section holds', () =>
	withForm(FOLDS, {}, (form) => {
		form.load({ name: 'n' });
		eq([holds(form, 'days'), holds(form, 'note')], ['Defaults', 'Empty']);
		form.load({ name: 'n', days: 120, note: 'x' });
		eq([holds(form, 'days'), holds(form, 'note')], ['1 value · days 120', '1 value · note x']);
	}));

test('form sections: open all, close all, and a found field opens its section', () =>
	withForm(FOLDS, {}, (form) => {
		press(form.element, 'Open all');
		eq(opened(form), ['needed', 'days', 'note', 'marked']);
		press(form.element, 'Close all');
		eq(opened(form), []);
		form.find('note', true);
		eq(opened(form), ['note']);
	}));

const AREA = schemaOf(
	{ area: { o: { lat: 'f', radiusKm: 'f' } } },
	{ area: { control: 'object', fields: { lat: { control: 'number' }, radiusKm: { control: 'number', min: 1 } } } },
);
const areaRules = ({ area }) =>
	area?.lat !== undefined && area.radiusKm === undefined
		? [{ path: 'area.radiusKm', text: 'Enter the radius, or clear the latitude.', group: true }]
		: [];
const described = (element) =>
	(element.getAttribute('aria-describedby') || '')
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent)
		.filter(Boolean);

test('form: the error of a group stands once at it, and only the field to change is invalid', () =>
	withForm(AREA, { rules: areaRules }, (form) => {
		const [lat, radius] = [form.find('area.lat'), form.find('area.radiusKm')];
		const group = form.element.querySelector('fieldset');
		form.load({ area: { lat: 1 } }, { reveal: true });
		const text = 'Enter the radius, or clear the latitude.';
		eq(errorsOf(form.element), [text]);
		eq(group.querySelector('legend + .cfg-error').textContent, text);
		eq([described(group), described(lat), described(radius)], [[text], [text], [text]]);
		eq([lat.getAttribute('aria-invalid'), radius.getAttribute('aria-invalid')], [null, 'true']);
		eq(form.problems()[0].field, radius);
		type(radius, '2');
		form.update();
		eq([errorsOf(form.element), described(lat), radius.getAttribute('aria-invalid')], [[], [], 'false']);
	}));

test('form: reveal shows the problems of fields that were not left', () =>
	withForm(schema, {}, (form) => {
		form.load({});
		eq(errorsOf(form.element), []);
		form.reveal();
		eq(errorsOf(form.element), ['Enter “name”.']);
		form.load({});
		eq(errorsOf(form.element), []);
	}));

test('form: what others find is shown unless the form reports that value itself', () => {
	const unchecked = () => [
		{ path: 'name', text: 'Twice.' },
		{ path: 'more', text: 'Unknown.' },
	];
	return withForm(schema, { unchecked }, (form) => {
		form.load({ name: 1 });
		eq(
			form.problems().map(({ path, text }) => [path, text]),
			[
				['name', 'Enter “name” as text.'],
				['more', 'Unknown.'],
			],
		);
	});
});

test('form: the headings of the sections have the level the page asks for', () =>
	withForm(schema, { level: 3 }, (form) => {
		eq(form.element.querySelectorAll('summary h3').length, 2);
	}));

test('form: the values also hold an entered default and what a condition hides', () =>
	withForm(schema, {}, (form) => {
		form.load({ name: 'a', url: 'x' });
		type(form.find('type'), 'file');
		eq(form.values(), { type: 'file', name: 'a', url: 'x' });
		eq(form.content().file, { name: 'a' });
	}));
