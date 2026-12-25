/* openLitfass config: the colours of an instance's theme, without the form
   (assets/themeform.js): reading and writing site/css/theme.css and what the
   colours mean for contrast. The tokens and roles are in
   assets/themetokens.js, the colour arithmetic in assets/colour.js. */
import { contrast, distance, mix, over, parse, splitArguments, toHex } from './colour.js';
import { DEFAULTS, GROUNDS, labelOf, MODES, PAIRS, STATES } from './themetokens.js';

/* distance in OKLab below which two colours are easily confused */
const CLOSE = 0.1;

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
	const scheme = /\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/gi;
	const text = condition.replace(scheme, (_all, wanted) =>
		wanted.toLowerCase() === mode ? '(min-width: 0px)' : '(max-width: -1px)',
	);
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
	const walk = (rules, mode) =>
		Array.prototype.forEach.call(rules, (rule) => {
			if (!rule.selectorText) {
				if (rule.cssRules && (!rule.media || mediaMatches(rule.media.mediaText, mode))) walk(rule.cssRules, mode);
				return;
			}
			const weights = rule.selectorText
				.split(/,(?![^(]*\))/)
				.filter((s) => {
					try {
						return root.matches(s);
					} catch {
						return false;
					}
				})
				.map(specificity);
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
	MODES.forEach((mode) =>
		Object.keys(found[mode]).forEach((name) => {
			const other = found[mode === 'light' ? 'dark' : 'light'][name];
			found[mode][name].both = !!other && other.rule === found[mode][name].rule;
		}),
	);
	return found;
}

const START =
	'/* openLitfass config UI: colours, start. Written by config.openlitfass.org; put rules of your own outside this block. */';
const END = '/* openLitfass config UI: colours, end */';
const BLOCK =
	/(?:\r?\n)?\/\* openLitfass config UI: colours, start\.[^*]*\*\/([\s\S]*?)\/\* openLitfass config UI: colours, end \*\/[^\S\n]*\n?/;

/* theme.css → { rest, values }: the colours of the form's block and
   everything else in the file, which the form never changes */
function split(css) {
	const text = String(css || '');
	const match = BLOCK.exec(text);
	if (!match) return { rest: text, values: empty() };
	const values = empty();
	const found = read(match[1]);
	Object.keys(found.light).forEach((name) => {
		values.light[name] = found.light[name].value;
	});
	Object.keys(found.dark).forEach((name) => {
		if (!found.dark[name].both) values.dark[name] = found.dark[name].value;
	});
	return { rest: text.slice(0, match.index) + text.slice(match.index + match[0].length), values: values };
}

/* What applies without the form's values: the core's defaults under the
   rest of theme.css. ownDark(name): dark mode has a value of its own, so
   a value for light mode must not reach it. */
function base(rest) {
	const found = read(rest);
	const tokens = { light: Object.assign({}, DEFAULTS.light), dark: Object.assign({}, DEFAULTS.light, DEFAULTS.dark) };
	Object.keys(found.light).forEach((name) => {
		tokens.light[name] = found.light[name].value;
	});
	Object.keys(found.dark).forEach((name) => {
		// tokens.css sets its dark values with more weight than a plain :root
		if (name in DEFAULTS.dark && found.dark[name].weight < 20) return;
		tokens.dark[name] = found.dark[name].value;
	});
	const own = (name) =>
		name in DEFAULTS.dark ||
		MODES.some((mode) => found[mode][name] && (!found[mode][name].both || found[mode][name].weight > 10));
	return { tokens: tokens, ownDark: own };
}

/* { rest, values } → theme.css */
function join(rest, values) {
	const known = base(rest);
	const blocks = { shared: [], light: [], dark: [] };
	const order = Object.keys(DEFAULTS.light);
	const names = (map) => Object.keys(map).sort((a, b) => order.indexOf(a) - order.indexOf(b));
	names(values.light).forEach((name) => {
		blocks[known.ownDark(name) ? 'light' : 'shared'].push(`${name}: ${values.light[name]};`);
	});
	names(values.dark).forEach((name) => blocks.dark.push(`${name}: ${values.dark[name]};`));
	if (!blocks.shared.length && !blocks.light.length && !blocks.dark.length) return rest;
	const lines = [START];
	const rule = (selector, list, indent) => {
		lines.push(`${indent + selector} {`);
		list.forEach((line) => lines.push(`${indent}  ${line}`));
		lines.push(`${indent}}`);
	};
	if (blocks.shared.length) rule(':root', blocks.shared, '');
	// the system's scheme and the visitor's own choice, as in tokens.css
	MODES.forEach((mode) => {
		if (!blocks[mode].length) return;
		lines.push(`@media (prefers-color-scheme: ${mode}) {`);
		rule(`:root:not([data-theme="${mode === 'light' ? 'dark' : 'light'}"])`, blocks[mode], '  ');
		lines.push('}');
		rule(`[data-theme="${mode}"]`, blocks[mode], '');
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
		Object.keys(values.light).forEach((name) => {
			if (mode === 'light' || !known.ownDark(name)) tokens[name] = values.light[name];
		});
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
				return sides.length === 2 && sides[0] && sides[1]
					? mix(sides[0].colour, sides[0].share, sides[1].colour, sides[1].share)
					: null;
			}
			const ref = /^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(text);
			if (!ref) return parse(text);
			if (ref[1] in tokens && seen.indexOf(ref[1]) < 0) return resolve(tokens[ref[1]], seen.concat([ref[1]]));
			return ref[2] ? resolve(ref[2], seen) : null;
		};
		Object.keys(DEFAULTS.light).forEach((name) => {
			result[mode][name] = resolve(tokens[name], [name]);
		});
	});
	return result;
}

/* the opaque colour of a ground; the page lies under everything */
function ground(set, name) {
	const white = { r: 255, g: 255, b: 255, a: 1 };
	const solid = (token) =>
		set[token]
			? over(set[token], token === '--color-bg' || !set['--color-bg'] ? white : over(set['--color-bg'], white))
			: null;
	const def = GROUNDS[name];
	if (!def) return solid(name);
	if (def.over) return set[def.over[0]] && solid(def.over[1]) ? over(set[def.over[0]], solid(def.over[1])) : null;
	const a = solid(def.mix[0]);
	const b = solid(def.mix[2]);
	const share = def.mix[1] / 100;
	if (!a || !b) return null;
	return {
		r: a.r * share + b.r * (1 - share),
		g: a.g * share + b.g * (1 - share),
		b: a.b * share + b.b * (1 - share),
		a: 1,
	};
}

/* the tokens a ground depends on */
const groundTokens = (name) =>
	GROUNDS[name] ? (GROUNDS[name].mix || GROUNDS[name].over).filter((t) => typeof t === 'string') : [name];

/* all pairs: [{ fg, on, min, light: { ratio, ok, fg, bg }, dark: … }] */
function pairs(set) {
	const list = [];
	PAIRS.forEach((pair) =>
		pair.on.forEach((on) => {
			const row = { fg: pair.fg, on: on, min: pair.min };
			MODES.forEach((mode) => {
				const fg = set[mode][pair.fg];
				const bg = ground(set[mode], on);
				const ratio = fg && bg ? contrast(fg, bg) : null;
				row[mode] = { ratio: ratio, ok: ratio === null || ratio >= pair.min, fg: fg, bg: bg };
			});
			list.push(row);
		}),
	);
	return list;
}

/* state colours the accent is easily confused with: [{ mode, state }] */
function closeStates(set) {
	const list = [];
	MODES.forEach((mode) =>
		STATES.forEach((state) => {
			const accent = set[mode]['--color-accent-500'];
			if (accent && set[mode][state] && distance(accent, set[mode][state]) < CLOSE)
				list.push({ mode: mode, state: state });
		}),
	);
	return list;
}

/* cut off, not rounded: 4.496 must not read as 4.5 */
const ratioText = (ratio) => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;

/* the pairs that fail at a token: its own as text; as a ground only once a
   colour was chosen for it */
function failingNotes(token, mode, chosen, pairs, before) {
	const notes = [];
	pairs.forEach((pair, i) => {
		const result = pair[mode];
		const isText = pair.fg === token;
		if (result.ok || !(isText || (chosen && groundTokens(pair.on).indexOf(token) >= 0))) return;
		notes.push(
			ratioText(result.ratio) +
				' ' +
				(isText ? `on “${labelOf(pair.on)}”` : `under “${labelOf(pair.fg)}”`) +
				', needs ' +
				pair.min +
				':1' +
				(before[i][mode].ratio === result.ratio ? ' (as in the default)' : ''),
		);
	});
	return notes;
}

/* what to say at one field, e.g. "3.90:1 on “Page background”, needs
   4.5:1". field: { token, mode, invalid }; values: the chosen colours;
   report: { pairs, before (without them), close (closeStates) } */
function fieldNotes(field, values, report) {
	const { token, mode } = field;
	if (field.invalid) return ['This is not a colour; the default is used. Write #2F3E4E or rgb(47 62 78 / 0.5).'];
	const chosen = token in values[mode] || (mode === 'dark' && token in values.light);
	const notes = failingNotes(token, mode, chosen, report.pairs, report.before);
	if (token === '--color-accent-500') {
		report.close
			.filter((hit) => hit.mode === mode)
			.forEach((hit) => notes.push(`Close to the state colour “${labelOf(hit.state)}”: the two are easily confused.`));
	}
	return notes;
}

/* how many of the pairs, counted per mode, have too little contrast */
function summary(pairs, before) {
	const failing = (list) => list.reduce((n, pair) => n + MODES.filter((mode) => !pair[mode].ok).length, 0);
	const count = failing(pairs);
	const total = pairs.length * MODES.length;
	const text = count
		? `⚠ ${count} of ${total} colour pairs have too little contrast (${failing(before)} without your changes). They are marked in the form and in the contrast table. You can keep them.`
		: `✓ All ${total} colour pairs have enough contrast.`;
	return { count: count, text: text };
}

const FILE = 'site/css/theme.css';

export { base, closeStates, colours, FILE, fieldNotes, groundTokens, join, pairs, ratioText, read, split, summary };
