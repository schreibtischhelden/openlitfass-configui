/* Go's strconv.ParseFloat. */

/* the names strconv.ParseFloat reads: "nan" without a sign, "inf" and
   "infinity" with or without one, in any case; else undefined */
function goSpecialFloat(s) {
	const m = /^(?:nan|([+-]?)inf(?:inity)?)$/i.exec(s);
	if (!m) return undefined;
	return m[1] === undefined ? NaN : m[1] === '-' ? -Infinity : Infinity;
}

/* strconv.ParseFloat; 0 for what it rejects, but ±Infinity beyond the
   float64 range */
function parseGoFloat(s) {
	const special = goSpecialFloat(s);
	if (special !== undefined) return special;
	if (GO_HEX_FLOAT.test(s)) return goParseFloat(s);
	const t = s.toLowerCase();
	if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t)) return 0;
	return Number(s);
}

/* strconv.ParseFloat for decimal and hex floats, with Go's digit
   separators; NaN for what Go rejects. Inf and NaN, which Go reads,
   are also NaN here: no caller accepts them. */
const GO_DEC_FLOAT = /^[+-]?(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/;
const GO_HEX_FLOAT =
	/^([+-]?)0[xX](?:_?([0-9a-fA-F](?:_?[0-9a-fA-F])*)(?:\.((?:[0-9a-fA-F](?:_?[0-9a-fA-F])*)?))?|\.([0-9a-fA-F](?:_?[0-9a-fA-F])*))[pP]([+-]?\d(?:_?\d)*)$/;
function goParseFloat(s) {
	if (GO_DEC_FLOAT.test(s)) return Number(s.replace(/_/g, ''));
	const m = GO_HEX_FLOAT.exec(s);
	if (!m) return NaN;
	const intPart = (m[2] || '').replace(/_/g, '');
	const frac = (m[2] !== undefined ? m[3] || '' : m[4]).replace(/_/g, '');
	let mant = BigInt(`0x0${intPart}${frac}`);
	if (mant === 0n) return m[1] === '-' ? -0 : 0;
	let exp = Number(m[5].replace(/_/g, '')) - 4 * frac.length;
	// Keep 60 bits and a sticky bit, so Number() rounds as Go does.
	const extra = mant.toString(2).length - 60;
	if (extra > 0) {
		const sticky = (mant & ((1n << BigInt(extra)) - 1n)) !== 0n ? 1n : 0n;
		mant = (mant >> BigInt(extra)) | sticky;
		exp += extra;
	}
	const half = Math.trunc(exp / 2);
	const v = Number(mant) * 2 ** half * 2 ** (exp - half);
	return m[1] === '-' ? -v : v;
}

export { GO_HEX_FLOAT, goParseFloat, goSpecialFloat, parseGoFloat };
