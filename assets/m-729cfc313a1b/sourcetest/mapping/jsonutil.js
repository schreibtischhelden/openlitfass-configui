/* mapping/jsonutil.go: JSON values as the core decodes them. */

/* json.Number: a number from a JSON sample, kept as its text like the
   core's mapping.DecodeJSON (UseNumber), so an id such as 1234567 stays
   "1234567" and ids beyond 2^53 keep their digits. */
class JSONNumber {
	constructor(text) {
		this.text = text;
	}
	toString() {
		return this.text;
	}
	toJSON() {
		return typeof JSON.rawJSON === 'function' ? JSON.rawJSON(this.text) : Number(this.text);
	}
}

/* JSON.parse that keeps numbers as JSONNumber; where the browser doesn't
   pass the source text to the reviver, the number as JS writes it. */
function parseJSONKeepNumbers(text) {
	return JSON.parse(text, (_key, value, context) => {
		if (typeof value !== 'number') return value;
		return new JSONNumber(context && typeof context.source === 'string' ? context.source : String(value));
	});
}

function isMap(v) {
	return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof JSONNumber);
}

export { isMap, JSONNumber, parseJSONKeepNumbers };
