/* The names of the keys of an object: the key a name in a file stands for and
   the one a mistyped name resembles. No DOM. */

/**
 * The key a name in a file stands for: the exact one or, as the core reads it
 * (encoding/json), the same in another case.
 *
 * @param {Record<string, any>} keys
 * @param {string} name
 * @returns {string | undefined}
 */
export function keyFor(keys, name) {
	if (Object.hasOwn(keys, name)) return name;
	const lower = name.toLowerCase();
	return Object.keys(keys).find((key) => key.toLowerCase() === lower);
}

function distance(a, b) {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++)
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return row[b.length];
}

/**
 * The known name a mistyped one most likely stands for, or ''.
 *
 * @param {string} name
 * @param {string[]} names
 */
export function nearest(name, names) {
	const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const want = plain(name);
	const same = names.find((known) => plain(known) === want);
	if (same) return same;
	let best = '';
	let bestDistance = Math.min(3, Math.ceil(want.length / 3) + 1);
	names.forEach((known) => {
		const d = distance(want, plain(known));
		if (d < bestDistance) {
			best = known;
			bestDistance = d;
		}
	});
	return best;
}
