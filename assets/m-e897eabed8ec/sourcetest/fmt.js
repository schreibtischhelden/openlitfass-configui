/* Go's fmt %v for float64 and the values of encoding/json. */
import { JSONNumber } from './mapping/jsonutil.js';

/* Go's fmt %v of a float64 ("1.234567e+06", "0.5", "1e-05") */
function formatFloat(f) {
	if (Number.isNaN(f)) return 'NaN';
	if (f === Infinity) return '+Inf';
	if (f === -Infinity) return '-Inf';
	if (f === 0) return Object.is(f, -0) ? '-0' : '0';
	const [mant, e] = Math.abs(f).toExponential().split('e');
	const exp = Number(e);
	const digits = mant.replace('.', '');
	const sign = f < 0 ? '-' : '';
	const nd = digits.length;
	const dp = exp + 1;
	let eprec = 6;
	if (eprec > nd && nd >= dp) eprec = nd;
	if (exp < -4 || exp >= eprec) {
		const m = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
		return `${sign + m}e${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
	}
	if (dp <= 0) return `${sign}0.${'0'.repeat(-dp)}${digits}`;
	if (dp >= nd) return sign + digits + '0'.repeat(dp - nd);
	return `${sign + digits.slice(0, dp)}.${digits.slice(dp)}`;
}

/* fmt.Sprintf("%v", v) for values from encoding/json */
function formatV(v) {
	if (v === null || v === undefined) return '<nil>';
	if (typeof v === 'string') return v;
	if (typeof v === 'number') return formatFloat(v);
	if (v instanceof JSONNumber) return v.text;
	if (typeof v === 'boolean') return String(v);
	if (Array.isArray(v)) return `[${v.map((x) => formatV(x)).join(' ')}]`;
	const keys = Object.keys(v).sort();
	return `map[${keys.map((k) => `${k}:${formatV(v[k])}`).join(' ')}]`;
}

export { formatFloat, formatV };
