/* The design tokens of the config UI (site/assets/configui.css,
   window.CONFIG_STYLES) and, with a core checkout, their parity with the
   core's web/css/tokens.css (window.CORE_TOKENS). Both are written by
   scripts/test.sh. A token the two files share by name has one value. */
import { eq, ok, test } from '../sourcetest/harness.js';

const MODES = ['light', 'dark'];
const DARK_MEDIA = '(prefers-color-scheme: dark)';
const DARK_AUTO = ':root:not([data-theme="light"])';
const DARK_CHOSEN = '[data-theme="dark"]';

// names the components rely on: renaming one away must not pass unnoticed
const SHARED = [
	'--bg-page',
	'--bg-surface',
	'--text-primary',
	'--border-color',
	'--accent-primary',
	'--focus-ring',
	'--control-min',
	'--space-4',
	'--radius-s',
	'--text-base',
	...['success', 'warning', 'danger', 'info'].flatMap((state) => [`--color-${state}-100`, `--color-${state}-500`]),
];

/* the custom properties of a style rule */
function declarations(rule) {
	const found = {};
	for (const name of rule.style) {
		if (name.startsWith('--')) found[name] = rule.style.getPropertyValue(name).trim().toLowerCase();
	}
	return found;
}

/* the token blocks of a stylesheet: light, dark by the system, dark by choice */
function blocks(css) {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(css);
	const found = { light: {}, auto: {}, chosen: {} };
	for (const rule of sheet.cssRules) {
		if (rule instanceof CSSMediaRule && rule.conditionText === DARK_MEDIA) {
			for (const inner of rule.cssRules) {
				if (inner instanceof CSSStyleRule && inner.selectorText === DARK_AUTO) {
					Object.assign(found.auto, declarations(inner));
				}
			}
		} else if (rule instanceof CSSStyleRule && rule.selectorText === ':root') {
			Object.assign(found.light, declarations(rule));
		} else if (rule instanceof CSSStyleRule && rule.selectorText === DARK_CHOSEN) {
			Object.assign(found.chosen, declarations(rule));
		}
	}
	return found;
}

/* what a mode sees */
const inMode = (found, mode) => (mode === 'light' ? found.light : { ...found.light, ...found.chosen });

test('tokens: both ways into dark mode give the same values', () => {
	const found = blocks(window.CONFIG_STYLES);
	ok(Object.keys(found.chosen).length > 0, 'no dark block found');
	eq(found.auto, found.chosen);
});

test('tokens: no raw colour outside the token blocks', () => {
	// Arrange: the stylesheet without its token blocks and comments
	const rules = window.CONFIG_STYLES.replace(/\/\*[\s\S]*?\*\//g, '').replace(
		/(:root(:not\(\[data-theme="light"\]\))?|\[data-theme="dark"\])\s*\{[^}]*\}/g,
		'',
	);
	// Act
	const raw = rules.match(/#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla|oklch)\(/gi) || [];
	// Assert
	eq(raw, []);
});

function parityTests() {
	for (const mode of MODES) {
		test(`tokens parity: shared tokens have the core's values, ${mode}`, () => {
			// Arrange
			const core = inMode(blocks(window.CORE_TOKENS), mode);
			const own = inMode(blocks(window.CONFIG_STYLES), mode);
			// Act
			const differences = Object.keys(own)
				.filter((name) => name in core && own[name] !== core[name])
				.map((name) => `${name}: core ${core[name]}, config UI ${own[name]}`);
			const missing = SHARED.filter((name) => !(name in core && name in own));
			// Assert
			eq(missing, [], 'missing on one side');
			eq(differences, []);
		});
	}
}

if (window.CORE_TOKENS) parityTests();
