/* openLitfass config: the colours of an instance's theme, without the form
   (assets/themeform.js): the colour tokens of the core with their default
   values, the roles the form offers, contrast, and reading and writing
   site/css/theme.css.

   A new colour token in the core's web/css/tokens.css needs an entry in
   DEFAULTS and one in ROLES (or in NOT_OFFERED, with the reason), and its
   text and background pairs in PAIRS. tests/theme/ fails until it has them. */
(function () {
	'use strict';

	const MODES = ['light', 'dark'];

	/* tokens.css: light holds every colour token, dark only those with a
	   value of their own in dark mode */
	const DEFAULTS = {
		light: {
			'--color-primary-50': '#E6E9EC',
			'--color-primary-200': '#A3ACB6',
			'--color-primary-500': '#2F3E4E',
			'--color-primary-700': '#222E3A',
			'--color-primary-900': '#151D25',
			'--color-neutral-0': '#FFFFFF',
			'--color-neutral-50': '#F4F4F2',
			'--color-neutral-200': '#4A4A48',
			'--color-neutral-400': '#868684',
			'--color-neutral-600': '#BDBDBB',
			'--color-neutral-900': '#1C1C1B',
			'--color-accent-500': '#B4532A',
			'--color-success-100': '#E2EBE4',
			'--color-success-500': '#4B8058',
			'--color-success-text-on-500': '#FFFFFF',
			'--color-warning-100': '#F6ECDE',
			'--color-warning-500': '#C98A2E',
			'--color-warning-text-on-500': '#1C1C1B',
			'--color-danger-100': '#F5DFDD',
			'--color-danger-500': '#C1392B',
			'--color-danger-text-on-500': '#FFFFFF',
			'--color-info-100': '#E0EAEE',
			'--color-info-500': '#3B7A94',
			'--color-info-text-on-500': '#FFFFFF',
			'--bg-page': 'var(--color-neutral-50)',
			'--bg-surface': 'var(--color-neutral-0)',
			'--text-primary': 'var(--color-neutral-900)',
			'--text-secondary': '#707070',
			'--border-color': '#DFDFDF',
			'--accent-primary': 'var(--color-primary-500)',
			'--accent-primary-text': '#FFFFFF',
			'--focus-ring': 'var(--color-info-500)',
			'--focus-ring-text': '#FFFFFF',
			'--color-bg': '#f6f5f1',
			'--color-surface': '#ffffff',
			'--color-text': '#232323',
			'--color-text-muted': '#6b6b6b',
			'--color-border': '#e4e2db',
			'--color-surface-ended': 'color-mix(in srgb, var(--color-bg) 97%, #000000)',
			'--color-text-ended': 'var(--color-text-muted)',
			'--color-disabled': 'color-mix(in srgb, var(--color-text-muted) 80%, var(--color-surface))',
			'--color-primary': 'var(--color-primary-500)',
			'--color-primary-mid': 'var(--color-primary-700)',
			'--color-primary-light': 'var(--color-primary-50)',
			'--color-accent': 'var(--color-accent-500)',
			'--color-accent-text': 'color-mix(in srgb, var(--color-accent-500) 90%, #000000)',
			'--color-primary-text': 'var(--accent-primary)',
			'--color-on-primary': '#ffffff',
			'--color-on-accent': '#ffffff',
			'--color-danger-surface': 'var(--color-danger-100)',
			'--color-on-danger-surface': '#5a1a13',
			'--color-hover': 'rgb(127 127 127 / 0.15)',
			'--color-search-bg': 'rgb(255 255 255 / 0.94)',
			'--color-search-text': '#1c1c1b',
			'--color-search-hover': 'rgb(0 0 0 / 0.08)',
			'--color-backdrop': 'rgb(0 0 0 / 0.4)',
			'--color-shadow': 'rgb(0 0 0 / 0.18)',
			'--color-shadow-strong': 'rgb(0 0 0 / 0.4)',
			'--color-map-pin-outline': '#ffffff',
		},
		dark: {
			'--bg-page': 'var(--color-primary-900)',
			'--bg-surface': 'var(--color-primary-700)',
			'--text-primary': 'var(--color-neutral-50)',
			'--text-secondary': 'var(--color-primary-200)',
			'--border-color': '#34414E',
			'--accent-primary': 'var(--color-primary-200)',
			'--accent-primary-text': 'var(--color-primary-900)',
			'--focus-ring': '#93B6C4',
			'--focus-ring-text': 'var(--color-primary-900)',
			'--color-bg': 'var(--bg-page)',
			'--color-surface': 'var(--bg-surface)',
			'--color-primary-light': 'var(--color-primary-200)',
			'--color-text': 'var(--text-primary)',
			'--color-text-muted': 'var(--text-secondary)',
			'--color-border': 'var(--border-color)',
			'--color-surface-ended': 'color-mix(in srgb, var(--color-bg) 75%, #000000)',
			'--color-disabled': 'color-mix(in srgb, var(--color-text-muted) 65%, var(--color-surface))',
			'--color-accent-text': 'color-mix(in srgb, var(--color-accent-500) 60%, #ffffff)',
			'--color-map-pin-outline': 'var(--color-primary-900)',
			'--color-danger-surface': '#3a1d1a',
			'--color-on-danger-surface': '#f5dfdd',
		},
	};

	/* the colours the form offers, in its order */
	const ROLES = [
		{ group: 'Brand and controls', items: [
			{ token: '--color-primary-500', label: 'Brand colour', hint: 'Header, and in light mode also buttons, links and times, unless they have a colour of their own below.' },
			{ token: '--color-primary', label: 'Header background' },
			{ token: '--color-on-primary', label: 'Text on the header' },
			{ token: '--accent-primary', label: 'Buttons and selection', hint: 'Fill of main buttons, selected chips and map pins.' },
			{ token: '--accent-primary-text', label: 'Text on buttons and selection' },
			{ token: '--color-primary-text', label: 'Links, times and headings', hint: 'Follows the buttons unless set.' },
			{ token: '--color-accent-500', label: 'Accent', hint: 'Fills: number of filters and notices. Choose one that differs from the state colours.' },
			{ token: '--color-on-accent', label: 'Text on the accent' },
			{ token: '--color-accent-text', label: 'Accent as text', hint: 'Category labels, saved star, active filter button. Follows the accent unless set.' },
		] },
		{ group: 'Page and text', items: [
			{ token: '--color-bg', label: 'Page background' },
			{ token: '--color-surface', label: 'Card background', hint: 'Event cards, toolbar, fields and chips.' },
			{ token: '--color-text', label: 'Text' },
			{ token: '--color-text-muted', label: 'Secondary text', hint: 'Place, price, footer.' },
			{ token: '--color-border', label: 'Borders', hint: 'Decorative: no minimum contrast.' },
			{ token: '--focus-ring', label: 'Keyboard focus', hint: 'Outline of the element that has the focus.' },
			{ token: '--color-disabled', label: 'Disabled controls', hint: 'Text, icon and border of a control that cannot be used at the moment.' },
		] },
		{ group: 'States', items: [
			{ token: '--color-success-500', label: 'Running' , hint: 'Badge and left edge; running cards are tinted with it.' },
			{ token: '--color-success-text-on-500', label: 'Text on “running”' },
			{ token: '--color-danger-500', label: 'Cancelled and sold out' },
			{ token: '--color-danger-text-on-500', label: 'Text on “cancelled” and “sold out”' },
			{ token: '--color-danger-surface', label: 'Notice of a cancelled event', hint: 'Background of the notice on the event’s page.' },
			{ token: '--color-on-danger-surface', label: 'Text of that notice' },
			{ token: '--color-surface-ended', label: 'Card of an ended event', hint: 'Follows the page background unless set.' },
			{ token: '--color-text-ended', label: 'Text of an ended event', hint: 'Follows the secondary text unless set.' },
		] },
		{ group: 'Search, map and shadows', items: [
			{ token: '--color-search-bg', label: 'Search field' },
			{ token: '--color-search-text', label: 'Text in the search field' },
			{ token: '--color-search-hover', label: 'Clear button of the search, pointed at' },
			{ token: '--color-hover', label: 'Header buttons, pointed at' },
			{ token: '--color-map-pin-outline', label: 'Outline of map pins' },
			{ token: '--color-backdrop', label: 'Shade behind dialogs' },
			{ token: '--color-shadow', label: 'Shadow' },
			{ token: '--color-shadow-strong', label: 'Strong shadow' },
		] },
	];

	/* colour tokens without an input: "via" names the role that sets the
	   token, the others are used by no stylesheet directly */
	const PALETTE = 'palette step: only the default of other roles';
	const UNUSED = 'not used by the core’s stylesheets';
	const LATER = 'kept for “few places”, which the core does not show yet';
	const NOT_OFFERED = {
		'--color-accent': { via: '--color-accent-500', why: 'the embed’s accent parameter sets --color-accent-500, so the form does too' },
		'--color-primary-50': { why: PALETTE },
		'--color-primary-200': { why: PALETTE },
		'--color-primary-700': { why: PALETTE },
		'--color-primary-900': { why: PALETTE },
		'--color-neutral-0': { why: PALETTE },
		'--color-neutral-50': { why: PALETTE },
		'--color-neutral-200': { why: PALETTE },
		'--color-neutral-400': { why: PALETTE },
		'--color-neutral-600': { why: PALETTE },
		'--color-neutral-900': { why: PALETTE },
		'--color-danger-100': { why: PALETTE },
		'--color-info-500': { why: PALETTE },
		'--color-success-100': { why: UNUSED },
		'--color-warning-100': { why: UNUSED },
		'--color-warning-500': { why: LATER },
		'--color-warning-text-on-500': { why: LATER },
		'--color-info-100': { why: UNUSED },
		'--color-info-text-on-500': { why: UNUSED },
		'--focus-ring-text': { why: UNUSED },
		'--color-primary-mid': { why: UNUSED },
		'--color-primary-light': { why: UNUSED },
		'--bg-page': { why: 'default of --color-bg in dark mode' },
		'--bg-surface': { why: 'default of --color-surface in dark mode' },
		'--text-primary': { why: 'default of --color-text in dark mode' },
		'--text-secondary': { why: 'default of --color-text-muted in dark mode' },
		'--border-color': { why: 'default of --color-border in dark mode' },
	};

	/* Grounds that are not a single token: mixed as the core's stylesheets do
	   (color-mix in srgb), or translucent over another token. */
	const GROUNDS = {
		running: { label: 'Running card', mix: ['--color-success-500', 12, '--color-surface'] },
		included: { label: 'Included chip', mix: ['--accent-primary', 35, '--color-surface'] },
		search: { label: 'Search field', over: ['--color-search-bg', '--color-primary'] },
	};

	const TEXT = 4.5;
	const COMPONENT = 3;

	/* every foreground on the grounds it appears on in the core */
	const PAIRS = [
		{ fg: '--color-on-primary', on: ['--color-primary'], min: TEXT },
		{ fg: '--accent-primary-text', on: ['--accent-primary'], min: TEXT },
		{ fg: '--color-primary-text', on: ['--color-bg', '--color-surface', 'running'], min: TEXT },
		{ fg: '--color-accent-text', on: ['--color-bg', '--color-surface', 'running', '--color-surface-ended'], min: TEXT },
		{ fg: '--color-on-accent', on: ['--color-accent-500'], min: TEXT },
		{ fg: '--color-text', on: ['--color-bg', '--color-surface', 'running', 'included'], min: TEXT },
		{ fg: '--color-text-muted', on: ['--color-bg', '--color-surface', 'running'], min: TEXT },
		{ fg: '--color-text-ended', on: ['--color-surface-ended'], min: TEXT },
		{ fg: '--color-success-text-on-500', on: ['--color-success-500'], min: TEXT },
		{ fg: '--color-danger-text-on-500', on: ['--color-danger-500'], min: TEXT },
		{ fg: '--color-on-danger-surface', on: ['--color-danger-surface'], min: TEXT },
		{ fg: '--color-search-text', on: ['search'], min: TEXT },
		{ fg: '--accent-primary', on: ['--color-bg', '--color-surface'], min: COMPONENT },
		{ fg: '--focus-ring', on: ['--color-bg', '--color-surface'], min: COMPONENT },
		{ fg: '--color-map-pin-outline', on: ['--accent-primary', '--color-accent-500'], min: COMPONENT },
		// WCAG asks nothing of a disabled control; it should stay visible all the same
		{ fg: '--color-disabled', on: ['--color-bg', '--color-surface'], min: COMPONENT },
	];

	const STATES = ['--color-danger-500', '--color-success-500'];
	/* distance in OKLab below which two colours are easily confused */
	const CLOSE = 0.1;

	const LABELS = {};
	ROLES.forEach((group) => group.items.forEach((role) => { LABELS[role.token] = role.label; }));
	const labelOf = (name) => (GROUNDS[name] ? GROUNDS[name].label : LABELS[name] || name);

	/* ---------- colours ---------- */

	let canvas = null;
	/* any other notation of a colour (names, hsl(), oklch() …), by the browser */
	function paint(text) {
		if (/^(currentcolor|inherit|initial|unset|revert|revert-layer)$/i.test(text) || /var\(/i.test(text)) return null;
		if (!window.CSS || !CSS.supports('color', text)) return null;
		if (!canvas) {
			canvas = document.createElement('canvas');
			canvas.width = canvas.height = 1;
		}
		const c = canvas.getContext('2d', { willReadFrequently: true });
		c.clearRect(0, 0, 1, 1);
		c.fillStyle = text;
		c.fillRect(0, 0, 1, 1);
		const d = c.getImageData(0, 0, 1, 1).data;
		return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
	}

	/* "#abc", "rgb(0 0 0 / 0.4)" … → { r, g, b, a } or null */
	function parse(text) {
		const value = String(text == null ? '' : text).trim();
		if (!value || /[;{}\\]|\/\*/.test(value)) return null;
		const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value);
		if (hex) {
			const h = hex[1].length < 6 ? hex[1].replace(/./g, '$&$&') : hex[1];
			const at = (i) => parseInt(h.slice(i, i + 2), 16);
			return { r: at(0), g: at(2), b: at(4), a: h.length === 8 ? at(6) / 255 : 1 };
		}
		const rgb = /^rgba?\(\s*(\d{1,3})\s*[ ,]\s*(\d{1,3})\s*[ ,]\s*(\d{1,3})\s*(?:[/,]\s*([\d.]+)(%?)\s*)?\)$/i.exec(value);
		if (rgb) {
			const channel = (n) => Math.min(255, Number(n));
			const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
			return { r: channel(rgb[1]), g: channel(rgb[2]), b: channel(rgb[3]), a: Math.min(1, alpha) };
		}
		return paint(value);
	}

	function toHex(c, withAlpha) {
		const two = (n) => Math.round(n).toString(16).padStart(2, '0');
		return '#' + two(c.r) + two(c.g) + two(c.b) + (withAlpha && c.a < 1 ? two(c.a * 255) : '');
	}

	/* c over an opaque ground */
	function over(c, ground) {
		const part = (k) => c[k] * c.a + ground[k] * (1 - c.a);
		return { r: part('r'), g: part('g'), b: part('b'), a: 1 };
	}

	const linear = (n) => {
		const s = n / 255;
		return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	};

	const luminance = (c) => 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b);

	/* color-mix(in srgb, a p%, b q%), premultiplied as CSS does; a share that
	   is not written is null */
	function mix(a, p, b, q) {
		if (p === null) p = q === null ? 50 : Math.max(0, 100 - q);
		if (q === null) q = Math.max(0, 100 - p);
		if (!(p + q > 0)) return null;
		const x = (p / (p + q)) * a.a;
		const y = (q / (p + q)) * b.a;
		const alpha = x + y;
		const part = (k) => (alpha ? (a[k] * x + b[k] * y) / alpha : 0);
		return { r: part('r'), g: part('g'), b: part('b'), a: alpha * Math.min(1, (p + q) / 100) };
	}

	/* "a, f(b, c)" → ["a", "f(b, c)"] */
	function splitArguments(text) {
		const parts = [''];
		let depth = 0;
		for (const char of text) {
			if (char === '(') depth++;
			if (char === ')') depth--;
			if (char === ',' && !depth) parts.push('');
			else parts[parts.length - 1] += char;
		}
		return parts.map((part) => part.trim());
	}

	/* WCAG contrast ratio of two colours; bg has to be opaque */
	function contrast(fg, bg) {
		const a = luminance(over(fg, bg));
		const b = luminance(bg);
		return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
	}

	function oklab(c) {
		const r = linear(c.r);
		const g = linear(c.g);
		const b = linear(c.b);
		const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
		const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
		const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
		return [
			0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
			1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
			0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
		];
	}

	function distance(a, b) {
		const x = oklab(a);
		const y = oklab(b);
		return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
	}

	/* ---------- the stylesheet ---------- */

	const empty = () => ({ light: {}, dark: {} });

	/* specificity as one number, enough for :root, classes and attributes */
	function specificity(selector) {
		const s = selector.replace(/:(not|is)\(/g, ' ');
		const count = (re) => (s.match(re) || []).length;
		return count(/#[\w-]+/g) * 100 + count(/\[[^\]]*\]|\.[\w-]+|(^|[^:]):[a-z]/g) * 10 + count(/(^|\s)[a-z][\w-]*/g);
	}

	/* a media condition with the system set to mode */
	function mediaMatches(condition, mode) {
		const scheme = /\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/ig;
		const text = condition.replace(scheme, (all, wanted) => (wanted.toLowerCase() === mode ? '(min-width: 0px)' : '(max-width: -1px)'));
		return window.matchMedia(text).matches;
	}

	/* The custom properties a stylesheet sets on the root element, for a
	   visitor whose system is light or dark: { light: { name: { value,
	   weight } }, dark: … }. "both" is true where light and dark take the
	   value from the same rule. */
	function read(css) {
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(String(css || '').replace(/@import[^;]*;/gi, ''));
		const root = document.implementation.createHTMLDocument('').documentElement;
		const found = empty();
		const walk = (rules, mode) => Array.prototype.forEach.call(rules, (rule) => {
			if (!rule.selectorText) {
				if (rule.cssRules && (!rule.media || mediaMatches(rule.media.mediaText, mode))) walk(rule.cssRules, mode);
				return;
			}
			const weights = rule.selectorText.split(/,(?![^(]*\))/).filter((s) => {
				try { return root.matches(s); } catch (e) { return false; }
			}).map(specificity);
			if (!weights.length) return;
			const weight = Math.max.apply(null, weights);
			Array.prototype.forEach.call(rule.style, (name) => {
				if (name.indexOf('--') !== 0) return;
				const old = found[mode][name];
				const important = rule.style.getPropertyPriority(name) === 'important' ? 10000 : 0;
				if (old && old.weight > weight + important) return;
				found[mode][name] = { value: rule.style.getPropertyValue(name).trim(), weight: weight + important, rule: rule };
			});
		});
		MODES.forEach((mode) => walk(sheet.cssRules, mode));
		MODES.forEach((mode) => Object.keys(found[mode]).forEach((name) => {
			const other = found[mode === 'light' ? 'dark' : 'light'][name];
			found[mode][name].both = !!other && other.rule === found[mode][name].rule;
		}));
		return found;
	}

	const START = '/* openLitfass config UI: colours, start. Written by config.openlitfass.org; put rules of your own outside this block. */';
	const END = '/* openLitfass config UI: colours, end */';
	const BLOCK = /(?:\r?\n)?\/\* openLitfass config UI: colours, start\.[^*]*\*\/([\s\S]*?)\/\* openLitfass config UI: colours, end \*\/[^\S\n]*\n?/;

	/* theme.css → { rest, values }: the colours of the form's block and
	   everything else in the file, which the form never changes */
	function split(css) {
		const text = String(css || '');
		const match = BLOCK.exec(text);
		if (!match) return { rest: text, values: empty() };
		const values = empty();
		const found = read(match[1]);
		Object.keys(found.light).forEach((name) => { values.light[name] = found.light[name].value; });
		Object.keys(found.dark).forEach((name) => { if (!found.dark[name].both) values.dark[name] = found.dark[name].value; });
		return { rest: text.slice(0, match.index) + text.slice(match.index + match[0].length), values: values };
	}

	/* What applies without the form's values: the core's defaults under the
	   rest of theme.css. ownDark(name): dark mode has a value of its own, so
	   a value for light mode must not reach it. */
	function base(rest) {
		const found = read(rest);
		const tokens = { light: Object.assign({}, DEFAULTS.light), dark: Object.assign({}, DEFAULTS.light, DEFAULTS.dark) };
		Object.keys(found.light).forEach((name) => { tokens.light[name] = found.light[name].value; });
		Object.keys(found.dark).forEach((name) => {
			// tokens.css sets its dark values with more weight than a plain :root
			if (name in DEFAULTS.dark && found.dark[name].weight < 20) return;
			tokens.dark[name] = found.dark[name].value;
		});
		const own = (name) => name in DEFAULTS.dark || MODES.some((mode) => found[mode][name] && (!found[mode][name].both || found[mode][name].weight > 10));
		return { tokens: tokens, ownDark: own };
	}

	/* { rest, values } → theme.css */
	function join(rest, values) {
		const known = base(rest);
		const blocks = { shared: [], light: [], dark: [] };
		const order = Object.keys(DEFAULTS.light);
		const names = (map) => Object.keys(map).sort((a, b) => order.indexOf(a) - order.indexOf(b));
		names(values.light).forEach((name) => {
			blocks[known.ownDark(name) ? 'light' : 'shared'].push(name + ': ' + values.light[name] + ';');
		});
		names(values.dark).forEach((name) => blocks.dark.push(name + ': ' + values.dark[name] + ';'));
		if (!blocks.shared.length && !blocks.light.length && !blocks.dark.length) return rest;
		const lines = [START];
		const rule = (selector, list, indent) => {
			lines.push(indent + selector + ' {');
			list.forEach((line) => lines.push(indent + '  ' + line));
			lines.push(indent + '}');
		};
		if (blocks.shared.length) rule(':root', blocks.shared, '');
		// the system's scheme and the visitor's own choice, as in tokens.css
		MODES.forEach((mode) => {
			if (!blocks[mode].length) return;
			lines.push('@media (prefers-color-scheme: ' + mode + ') {');
			rule(':root:not([data-theme="' + (mode === 'light' ? 'dark' : 'light') + '"])', blocks[mode], '  ');
			lines.push('}');
			rule('[data-theme="' + mode + '"]', blocks[mode], '');
		});
		lines.push(END, '');
		return rest + (rest && !/\n$/.test(rest) ? '\n' : '') + (rest.trim() ? '\n' : '') + lines.join('\n');
	}

	/* ---------- the result: every token as a colour, and what it means ---------- */

	/* the colours in effect: { light: { name: colour or null }, dark: … } */
	function colours(rest, values) {
		const known = base(rest);
		const result = empty();
		MODES.forEach((mode) => {
			const tokens = Object.assign({}, known.tokens[mode]);
			Object.keys(values.light).forEach((name) => { if (mode === 'light' || !known.ownDark(name)) tokens[name] = values.light[name]; });
			if (mode === 'dark') Object.assign(tokens, values.dark);
			// one side of a color-mix(): "colour" or "colour 40%"
			const side = (text, seen) => {
				const share = /^([\s\S]*?)\s+([\d.]+)%$/.exec(text);
				const colour = resolve(share ? share[1] : text, seen);
				return colour && { colour: colour, share: share ? Number(share[2]) : null };
			};
			const resolve = (value, seen) => {
				const text = String(value).trim();
				const mixed = /^color-mix\(\s*in\s+srgb\s*,([\s\S]*)\)$/i.exec(text);
				if (mixed && /var\(/i.test(text)) {
					const sides = splitArguments(mixed[1]).map((part) => side(part, seen));
					return sides.length === 2 && sides[0] && sides[1] ? mix(sides[0].colour, sides[0].share, sides[1].colour, sides[1].share) : null;
				}
				const ref = /^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(text);
				if (!ref) return parse(text);
				if (ref[1] in tokens && seen.indexOf(ref[1]) < 0) return resolve(tokens[ref[1]], seen.concat([ref[1]]));
				return ref[2] ? resolve(ref[2], seen) : null;
			};
			Object.keys(DEFAULTS.light).forEach((name) => { result[mode][name] = resolve(tokens[name], [name]); });
		});
		return result;
	}

	/* the opaque colour of a ground; the page lies under everything */
	function ground(set, name) {
		const white = { r: 255, g: 255, b: 255, a: 1 };
		const solid = (token) => (set[token] ? over(set[token], token === '--color-bg' || !set['--color-bg'] ? white : over(set['--color-bg'], white)) : null);
		const def = GROUNDS[name];
		if (!def) return solid(name);
		if (def.over) return set[def.over[0]] && solid(def.over[1]) ? over(set[def.over[0]], solid(def.over[1])) : null;
		const a = solid(def.mix[0]);
		const b = solid(def.mix[2]);
		const share = def.mix[1] / 100;
		if (!a || !b) return null;
		return { r: a.r * share + b.r * (1 - share), g: a.g * share + b.g * (1 - share), b: a.b * share + b.b * (1 - share), a: 1 };
	}

	/* the tokens a ground depends on */
	const groundTokens = (name) => (GROUNDS[name] ? (GROUNDS[name].mix || GROUNDS[name].over).filter((t) => typeof t === 'string') : [name]);

	/* all pairs: [{ fg, on, min, light: { ratio, ok, fg, bg }, dark: … }] */
	function pairs(set) {
		const list = [];
		PAIRS.forEach((pair) => pair.on.forEach((on) => {
			const row = { fg: pair.fg, on: on, min: pair.min };
			MODES.forEach((mode) => {
				const fg = set[mode][pair.fg];
				const bg = ground(set[mode], on);
				const ratio = fg && bg ? contrast(fg, bg) : null;
				row[mode] = { ratio: ratio, ok: ratio === null || ratio >= pair.min, fg: fg, bg: bg };
			});
			list.push(row);
		}));
		return list;
	}

	/* state colours the accent is easily confused with: [{ mode, state }] */
	function closeStates(set) {
		const list = [];
		MODES.forEach((mode) => STATES.forEach((state) => {
			const accent = set[mode]['--color-accent-500'];
			if (accent && set[mode][state] && distance(accent, set[mode][state]) < CLOSE) list.push({ mode: mode, state: state });
		}));
		return list;
	}

	window.OLTheme = {
		FILE: 'site/css/theme.css',
		MODES: MODES,
		DEFAULTS: DEFAULTS,
		ROLES: ROLES,
		NOT_OFFERED: NOT_OFFERED,
		GROUNDS: GROUNDS,
		PAIRS: PAIRS,
		labelOf: labelOf,
		groundTokens: groundTokens,
		parse: parse,
		toHex: toHex,
		contrast: contrast,
		distance: distance,
		read: read,
		split: split,
		join: join,
		base: base,
		colours: colours,
		pairs: pairs,
		closeStates: closeStates,
	};
})();
