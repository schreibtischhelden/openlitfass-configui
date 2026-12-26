/* Steps along a path such as “places[2].origin.address.url”, the notation of
   the problems a form shows. No DOM. */

const isAt = (rest, name) => rest === name || rest.startsWith(`${name}.`) || rest.startsWith(`${name}[`);

/**
 * The key a path starts with, and the path below it. Names of a map may hold
 * dots: the longest one that fits counts.
 *
 * @param {string} rest
 * @param {string[]} names The keys of the object.
 * @returns {{ name: string, rest: string } | null}
 */
export function intoKey(rest, names) {
	const name = names
		.filter((candidate) => isAt(rest, candidate))
		.reduce((best, candidate) => (best === null || candidate.length > best.length ? candidate : best), null);
	return name === null ? null : { name, rest: rest.slice(name.length).replace(/^\./, '') };
}

/**
 * The index a path starts with, and the path below it.
 *
 * @param {string} rest
 * @returns {{ index: number, rest: string } | null}
 */
export function intoIndex(rest) {
	const match = /^\[(\d+)\]\.?(.*)$/s.exec(rest);
	return match ? { index: Number(match[1]), rest: match[2] } : null;
}

/** @param {string} path @param {string} name */
export const join = (path, name) => (path ? `${path}.${name}` : name);
