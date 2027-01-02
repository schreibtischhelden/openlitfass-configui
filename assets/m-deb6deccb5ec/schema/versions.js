/* The versions of the instance format and the schema of each
   (docs/schema.md). The current one is loaded with this module, older ones
   on demand. */

import { CORE_SCHEMA as CURRENT_SCHEMA } from './core/0.16.0.js';
import { categories } from './fields/categories.js';
import { holidays } from './fields/holidays.js';
import { inbox } from './fields/inbox.js';
import { instance } from './fields/instance.js';
import { places } from './fields/places.js';
import { source } from './fields/source.js';
import { resolve } from './resolve.js';

export { CURRENT_SCHEMA };

/** The additions of each kind of file, written for the current version. */
export const ADDITIONS = { categories, holidays, inbox, instance, places, source };

/** Newest last; `id` is “none” or the version of a step of migrations.js. */
export const VERSIONS = [
	{ id: 'none', label: 'none (up to 0.15.x)' },
	{ id: '0.16.0', label: '0.16.0' },
];

export const CURRENT = VERSIONS[VERSIONS.length - 1].id;

/** The generated part and the overrides of each version. */
const PARTS = {
	none: async () => {
		const [core, changed] = await Promise.all([import('./core/none.js'), import('./overrides/none.js')]);
		return { core: core.CORE_SCHEMA, overrides: changed.overrides };
	},
	'0.16.0': async () => ({ core: CURRENT_SCHEMA, overrides: {} }),
};

/** The generated parts that are there, by version. */
const cores = new Map([[CURRENT, CURRENT_SCHEMA]]);

/**
 * The generated part of a version, for code that cannot wait: undefined until
 * load() has fetched it.
 *
 * @param {string} version An id of VERSIONS.
 */
export const coreOf = (version) => cores.get(version);

/**
 * The schema of a version of the format: `core` is its generated part, which
 * the field check of corecheck.js takes, and `schema(kind)` the resolved
 * schema of a kind of file.
 *
 * @param {string} version An id of VERSIONS.
 */
export async function load(version) {
	const entry = VERSIONS.find((v) => v.id === version);
	if (!entry) throw new RangeError(`no schema of the version ${version}`);
	const { core, overrides } = await PARTS[entry.id]();
	cores.set(entry.id, core);
	return {
		...entry,
		core,
		/** @param {string} kind */
		schema: (kind) => resolve(kind, core[kind], ADDITIONS[kind], overrides[kind]),
	};
}
