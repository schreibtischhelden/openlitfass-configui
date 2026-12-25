/* The colours of the theme form (site/assets/theme.js): contrast, reading
   and writing theme.css and, with the core's stylesheets
   (window.CORE_TOKENS, window.CORE_STYLES, written by scripts/test.sh),
   the parity of the colour roles. */

import * as Colour from '../../site/assets/colour.js';
import * as Theme from '../../site/assets/theme.js';
import { setUpThemePage } from '../../site/assets/themeform.js';
import * as Tokens from '../../site/assets/themetokens.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const none = () => ({ light: {}, dark: {} });
const hex = (c) => Colour.toHex(c, true);
const offered = Tokens.ROLES.flatMap((group) => group.items.map((role) => role.token));

/* ---------- colours ---------- */

test('theme: reads the notations of a colour', () => {
	eq(Colour.parse('#abc'), { r: 170, g: 187, b: 204, a: 1 });
	eq(Colour.parse('#2F3E4E'), { r: 47, g: 62, b: 78, a: 1 });
	eq(Colour.parse('rgb(0 0 0 / 0.4)'), { r: 0, g: 0, b: 0, a: 0.4 });
	eq(Colour.parse('rgba(1, 2, 3, 50%)'), { r: 1, g: 2, b: 3, a: 0.5 });
	eq(hex(Colour.parse('hsl(0 100% 50%)')), '#ff0000');
});

test('theme: refuses what is not a single colour', () => {
	['', 'bluish', '#12345', 'currentColor', 'inherit', 'red; } body { color: red', 'red/**/', 'var(--x)'].forEach(
		(text) => eq(Colour.parse(text), null, text),
	);
});

test('theme: contrast follows WCAG', () => {
	const at = (a, b) => Colour.contrast(Colour.parse(a), Colour.parse(b)).toFixed(2);
	eq(at('#000', '#fff'), '21.00');
	eq(at('#fff', '#fff'), '1.00');
	eq(at('#767676', '#fff'), '4.54');
	// translucent text counts as what is seen
	eq(at('rgb(0 0 0 / 0.2)', '#fff'), at('#cccccc', '#fff'));
});

test('theme: a failing pair is reported for the mode it fails in', () => {
	// Arrange
	const values = none();
	values.light['--color-text'] = '#cccccc';
	// Act
	const pair = Theme.pairs(Theme.colours('', values)).find(
		(p) => p.fg === '--color-text' && p.on === '--color-surface',
	);
	// Assert
	eq([pair.light.ok, pair.dark.ok], [false, true]);
});

test('theme: a mix of roles is computed as the browser does', () => {
	const rest =
		':root { --color-on-accent: color-mix(in srgb, var(--color-accent-500) 25%, #000000); --color-on-primary: color-mix(in srgb, var(--color-accent-500), var(--color-neutral-0, red) 50%); --color-text: color-mix(in srgb, var(--color-nothing) 50%, #000); --focus-ring: color-mix(in srgb, var(--color-accent-500) 50%, rgb(0 0 0 / 0)); }';
	const set = Theme.colours(`${rest}\n:root { --color-accent-500: #c86400; }`, none()).light;
	eq(hex(set['--color-on-accent']), '#321900');
	eq(hex(set['--color-on-primary']), '#e4b280');
	eq(set['--color-text'], null);
	eq(hex(set['--focus-ring']), '#c8640080');
});

test('theme: the accent as text and the ended card follow their colours', () => {
	// Arrange
	const values = none();
	const before = Theme.colours('', values);
	values.light['--color-accent-500'] = '#5B3FA0';
	values.light['--color-bg'] = '#ffffff';
	// Act
	const after = Theme.colours('', values);
	// Assert
	eq([hex(before.light['--color-accent-text']), hex(after.light['--color-accent-text'])], ['#a24b26', '#523990']);
	eq([hex(before.dark['--color-accent-text']), hex(after.dark['--color-accent-text'])], ['#d2987f', '#9d8cc6']);
	eq(hex(after.light['--color-surface-ended']), '#f7f7f7');
});

test('theme: every text and component pair of the default theme passes', () => {
	const low = Theme.pairs(Theme.colours('', none()))
		.filter((pair) => !pair.light.ok || !pair.dark.ok)
		.map((pair) => `${pair.fg} on ${pair.on}`);
	eq(low, []);
});

test('theme: an accent near a state colour is reported', () => {
	const at = (accent) => {
		const values = none();
		values.light['--color-accent-500'] = accent;
		return Theme.closeStates(Theme.colours('', values))
			.filter((hit) => hit.mode === 'light')
			.map((hit) => hit.state);
	};
	eq(at('#C0392B'), ['--color-danger-500']);
	eq(at('#4B8058'), ['--color-success-500']);
	eq(at('#5B3FA0'), []);
});

/* ---------- theme.css ---------- */

test('theme: nothing chosen leaves the file as it is', () => {
	['', ':root { --color-bg: red; }', '/* own */\r\n:root { }\r\n\r\n\r\n'].forEach((css) =>
		eq(Theme.join(css, none()), css),
	);
});

test('theme: colours and the rest of the file survive writing and reading', () => {
	// Arrange
	const values = none();
	values.light['--color-bg'] = '#fafafa';
	values.light['--color-accent-500'] = '#5B3FA0';
	values.dark['--color-accent-500'] = '#B9A5F0';
	values.dark['--color-surface'] = '#222222';
	[
		'',
		'/* own */\n@font-face { font-family: X; src: url(x.woff2); }\n',
		'/* own */\r\n:root { --x: 1; }\r\n\r\n',
	].forEach((rest) => {
		// Act
		const back = Theme.split(Theme.join(rest, values));
		// Assert
		eq(back, { rest: rest, values: values });
	});
});

test('theme: writing twice gives the same file', () => {
	const values = none();
	values.light['--color-primary-500'] = '#113355';
	const once = Theme.join(':root { --x: 1; }', values);
	const back = Theme.split(once);
	eq(Theme.join(back.rest, back.values), once);
});

test('theme: a light colour does not reach a dark mode with its own default', () => {
	// Arrange
	const values = none();
	values.light['--color-bg'] = '#ffeedd';
	// Act
	const found = Theme.read(Theme.join('', values));
	const set = Theme.colours('', values);
	// Assert
	eq(found.light['--color-bg'].value, '#ffeedd');
	ok(!('--color-bg' in found.dark), 'dark mode gets the light background');
	eq(hex(set.light['--color-bg']), '#ffeedd');
	eq(hex(set.dark['--color-bg']), '#151d25');
});

test('theme: a light colour without a dark default applies to both', () => {
	const values = none();
	values.light['--color-accent-500'] = '#5B3FA0';
	const set = Theme.colours('', values);
	eq(hex(set.dark['--color-accent-500']), '#5b3fa0');
	eq(Theme.read(Theme.join('', values)).dark['--color-accent-500'].value, '#5B3FA0');
});

test('theme: the brand colour reaches the roles that follow it', () => {
	const values = none();
	values.light['--color-primary-500'] = '#113355';
	const set = Theme.colours('', values);
	['--color-primary', '--accent-primary', '--color-primary-text'].forEach((token) =>
		eq(hex(set.light[token]), '#113355', token),
	);
	eq(hex(set.dark['--accent-primary']), '#a3acb6');
});

test('theme: colours of the instance’s own rules count as its defaults', () => {
	// Arrange
	const rest =
		':root { --color-red: #aa0000; --color-accent-500: var(--color-red); }\n' +
		'@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --color-accent-500: #ff8888; } }\n' +
		'[data-theme="dark"] { --color-accent-500: #ff8888; }\n';
	const values = none();
	// Act
	const before = Theme.colours(rest, values);
	values.light['--color-accent-500'] = '#00aa00';
	const after = Theme.colours(rest, values);
	// Assert
	eq([hex(before.light['--color-accent-500']), hex(before.dark['--color-accent-500'])], ['#aa0000', '#ff8888']);
	eq([hex(after.light['--color-accent-500']), hex(after.dark['--color-accent-500'])], ['#00aa00', '#ff8888']);
	ok(
		!('--color-accent-500' in Theme.read(Theme.join('', values)).light) ||
			!/^:root/m.test(Theme.join(rest, values).split('start.')[1]),
		'written for both modes',
	);
});

/* ---------- the table ---------- */

test('theme: every token is either offered or has a reason for none', () => {
	eq(offered.concat(Object.keys(Tokens.NOT_OFFERED)).sort(), Object.keys(Tokens.DEFAULTS.light).sort());
});

test('theme: every pair names known colours', () => {
	Tokens.PAIRS.forEach((pair) =>
		[pair.fg].concat(pair.on).forEach((name) => ok(offered.indexOf(name) >= 0 || Tokens.GROUNDS[name], name)),
	);
});

/* ---------- parity with the core ---------- */

/* the tests that need the data scripts/test.sh takes from the core */
function parityTests() {
	/* the colour tokens of tokens.css, as DEFAULTS holds them */
	function coreColours() {
		const found = Theme.read(window.CORE_TOKENS);
		const value = (mode, name) => (found[mode][name] || found.light[name])?.value;
		const isColour = (name, seen) => {
			const text = value('light', name) || '';
			const ref = /^var\((--[\w-]+)\)$/.exec(text);
			if (ref) return seen.indexOf(ref[1]) < 0 && isColour(ref[1], seen.concat([ref[1]]));
			return /^color-mix\(/.test(text) || !!Colour.parse(text);
		};
		const result = none();
		Object.keys(found.light)
			.filter((name) => isColour(name, [name]))
			.forEach((name) => {
				result.light[name] = value('light', name);
			});
		Object.keys(found.dark)
			.filter((name) => !found.dark[name].both)
			.forEach((name) => {
				result.dark[name] = value('dark', name);
			});
		return result;
	}

	Tokens.MODES.forEach((mode) => {
		test(`theme parity: the form knows every colour token of the core, ${mode}`, () => {
			// Arrange
			const core = coreColours()[mode];
			const known = Tokens.DEFAULTS[mode];
			// Act
			const differences = Object.keys(Object.assign({}, core, known))
				.filter((name) => String(core[name]).toLowerCase() !== String(known[name]).toLowerCase())
				.map((name) => `${name}: core ${core[name]}, form ${known[name]}`);
			// Assert
			ok(Object.keys(core).length > 10, 'tokens.css was not read');
			eq(differences, []);
		});
	});

	test('theme parity: every colour the core’s stylesheets use can be set', () => {
		// Arrange
		const used = new Set((window.CORE_STYLES.match(/var\(--[\w-]+/g) || []).map((m) => m.slice(4)));
		// Act
		const gaps = Object.keys(Tokens.NOT_OFFERED).filter((name) => used.has(name) && !Tokens.NOT_OFFERED[name].via);
		// Assert
		ok(used.has('--color-bg'), 'the stylesheets were not read');
		eq(gaps, []);
	});

	test('theme parity: a token set through another role is only its alias', () => {
		Object.keys(Tokens.NOT_OFFERED)
			.filter((name) => Tokens.NOT_OFFERED[name].via)
			.forEach((name) => {
				eq(coreColours().light[name], `var(${Tokens.NOT_OFFERED[name].via})`, name);
			});
	});
}

if (window.CORE_TOKENS) parityTests();

/* ---------- what the form says ---------- */

const report = (values) => {
	const set = Theme.colours('', values);
	return { pairs: Theme.pairs(set), before: Theme.pairs(Theme.colours('', none())), close: Theme.closeStates(set) };
};
const notes = (token, values) =>
	Theme.fieldNotes({ token: token, mode: 'light', invalid: false }, values, report(values));

test('theme: a field says where its colour is hard to read', () => {
	const values = none();
	values.light['--color-text'] = '#cccccc';
	ok(
		notes('--color-text', values).some((note) => note.includes('on “Card background”, needs 4.5:1')),
		'no note',
	);
	// the ground is only blamed once a colour was chosen for it
	eq(notes('--color-surface', values), []);
});

test('theme: an invalid field only says so', () => {
	const got = Theme.fieldNotes({ token: '--color-text', mode: 'light', invalid: true }, none(), report(none()));
	eq(got.length, 1);
});

test('theme: the summary counts the failing pairs of both modes', () => {
	const values = none();
	values.light['--color-text'] = '#cccccc';
	const { pairs, before } = report(values);
	const got = Theme.summary(pairs, before);
	ok(got.count > 0 && got.text.startsWith(`⚠ ${got.count} of ${pairs.length * 2} `), got.text);
});

test('theme page: every text of the form and the previews exists', () => {
	// Arrange
	const main = document.createElement('main');
	for (const part of ['bar', '', 'contrast', 'output']) {
		const box = document.createElement('div');
		box.setAttribute(part ? `data-cfg-theme-${part}` : 'data-cfg-theme', '');
		main.append(box);
	}
	document.body.append(main);
	// Act
	setUpThemePage(main);
	const missing = [...main.querySelectorAll('*')]
		.flatMap((node) => [node.children.length ? '' : node.textContent, node.getAttribute('aria-label') || ''])
		.filter((text) => /^(theme|form)\.[\w.-]+$/.test(text));
	main.remove();
	// Assert
	eq(missing, []);
});
