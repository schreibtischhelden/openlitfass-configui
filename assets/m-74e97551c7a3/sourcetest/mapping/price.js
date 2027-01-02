/* mapping/price.go: the price of an event. */
import { goRegexp } from '../regexp/regexp.js';
import { goSpecialFloat, parseGoFloat } from '../strconv.js';
import { trimSpace } from '../strings.js';
import { JSONNumber } from './jsonutil.js';
import { getBool, getFloat, getPath, getString } from './path.js';
import { regexNote, regexValue } from './rules.js';

/* mapping.PriceRule.resolve: freePath takes precedence over every amount;
   where it resolves and isn't true, a free result becomes "price unknown" */
function resolvePrice(item, r, notes) {
	r = r || {};
	if (r.freePath && getBool(item, r.freePath)) return { free: true, amount: null };
	const p = r.advancePath || r.doorPath ? resolveLabelledPrice(item, r, notes) : resolveAmountPrice(item, r, notes);
	if (p.free && r.freePath && getPath(item, r.freePath) !== undefined) return { free: false, amount: null };
	return p;
}

/* mapping.PriceRule.resolveAmount: the price without a kind */
function resolveAmountPrice(item, r, notes) {
	const unknown = { free: false, amount: null };
	if (r.amountRegex && r.amountPath) {
		const rx = goRegexp(r.amountRegex);
		if (rx.error) {
			notes.push(regexNote('price', 'amount regex', rx));
			return unknown;
		}
		const v = regexValue(rx, getString(item, r.amountPath));
		if (v === '') return r.unknownIfMissing ? unknown : { free: true, amount: null };
		return amountPrice(parseGoFloat(v.replace(',', '.')));
	}
	if (r.unknownIfMissing && r.amountPath && getString(item, r.amountPath) === '') return unknown;
	if (!r.amountPath) return { free: true, amount: null };
	return amountPrice(getFloat(item, r.amountPath));
}

/* mapping.amountPrice: 0 is free, a non-finite number is no amount (unknown) */
function amountPrice(amount) {
	if (!Number.isFinite(amount)) return { free: false, amount: null };
	if (amount === 0) return { free: true, amount: null };
	return { free: false, amount: amount };
}

/* mapping.PriceRule.resolveLabelled: advance (Vorverkauf) and door (Abendkasse) win over amountPath */
function resolveLabelledPrice(item, r, notes) {
	const adv = labelledAmount(item, r.advancePath, r.advanceRegex, 'advance', notes);
	const door = labelledAmount(item, r.doorPath, r.doorRegex, 'door', notes);
	const p = { free: false, amount: null };
	if (adv > 0) p.advance = adv;
	if (door > 0) p.door = door;
	if (p.advance !== undefined || p.door !== undefined) return p;
	if (adv === 0 || door === 0) return { free: true, amount: null };
	if (r.unknownIfMissing || adv === null || door === null) return { free: false, amount: null };
	return { free: true, amount: null };
}

/* mapping.labelledAmount; undefined = not found, null = a non-finite
   number, which is no amount but makes the price unknown */
function labelledAmount(item, path, regex, kind, notes) {
	if (!path) return undefined;
	let v;
	if (regex) {
		const rx = goRegexp(regex);
		if (rx.error) {
			notes.push(regexNote('price', `${kind} regex`, rx));
			return undefined;
		}
		const s = trimSpace(regexValue(rx, getString(item, path)));
		if (s === '') return undefined;
		v = parseAmountText(s);
		if (v === undefined) v = 0; // "frei"
	} else {
		const raw = getPath(item, path);
		if (typeof raw === 'number') v = raw;
		else if (raw instanceof JSONNumber) v = Number(raw.text);
		else if (typeof raw === 'string') v = parseAmountText(raw);
	}
	return v === undefined || Number.isFinite(v) ? v : null;
}

/* mapping.parseAmountText: strconv.ParseFloat without hex floats and separators; undefined for what it rejects */
function parseAmountText(s) {
	const t = trimSpace(s);
	if (/[xX_]/.test(t)) return undefined;
	const u = t.replace(',', '.').toLowerCase();
	const special = goSpecialFloat(u);
	if (special !== undefined) return special;
	if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(u)) return undefined;
	return Number(u);
}

export { resolvePrice };
