/* openLitfass config: colours as { r, g, b, a }: reading a CSS notation,
   mixing, contrast and the distance between two of them. Only notations
   beyond hex and rgb() need the browser. */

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
	const rgb = /^rgba?\(\s*(\d{1,3})\s*[ ,]\s*(\d{1,3})\s*[ ,]\s*(\d{1,3})\s*(?:[/,]\s*([\d.]+)(%?)\s*)?\)$/i.exec(
		value,
	);
	if (rgb) {
		const channel = (n) => Math.min(255, Number(n));
		const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
		return { r: channel(rgb[1]), g: channel(rgb[2]), b: channel(rgb[3]), a: Math.min(1, alpha) };
	}
	return paint(value);
}

function toHex(c, withAlpha) {
	const two = (n) => Math.round(n).toString(16).padStart(2, '0');
	return `#${two(c.r)}${two(c.g)}${two(c.b)}${withAlpha && c.a < 1 ? two(c.a * 255) : ''}`;
}

/* c over an opaque ground */
function over(c, ground) {
	const part = (k) => c[k] * c.a + ground[k] * (1 - c.a);
	return { r: part('r'), g: part('g'), b: part('b'), a: 1 };
}

const linear = (n) => {
	const s = n / 255;
	return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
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

export { contrast, distance, mix, over, parse, splitArguments, toHex };
