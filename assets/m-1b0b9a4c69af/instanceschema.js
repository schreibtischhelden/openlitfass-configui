/* openLitfass config: the schema (assets/schema/versions.js) the files of an
   instance are edited and checked with. It follows from the format of the
   files themselves, so the form, the check and what is saved cannot differ:
   an instance in an older format has the schema of that format until it is
   updated, any other the current one. No DOM. */
import { parsed } from './instancefiles.js';
import { schemaId, status } from './migrations.js';
import { CURRENT, VERSIONS } from './schema/versions.js';

/** @typedef {{ id: string, label: string }} Version an entry of VERSIONS */

/**
 * The schema for a version of the format, e.g. '0.15.0'.
 *
 * @param {string} version
 * @returns {Version}
 */
export function schemaFor(version) {
	const id = schemaId(version);
	return VERSIONS.find((v) => v.id === id) || VERSIONS[VERSIONS.length - 1];
}

/**
 * The schema of an instance. One without instance.json, in a newer format or
 * with a schemaVersion that is none has the current one.
 *
 * @param {Record<string, string>} files { path: text }
 * @returns {Version}
 */
export function schemaOf(files) {
	const config = parsed(files, 'instance.json');
	const now = config ? status(config) : null;
	return now?.state === 'outdated' ? schemaFor(now.version) : schemaFor(CURRENT);
}
